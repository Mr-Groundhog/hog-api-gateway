package requestplugin

import (
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/pkg/jsplugin"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
	"github.com/tidwall/gjson"
)

const requestFilterExcerptElision = "\n[…]\n"

// requestFilterHit holds the bounded evidence of a request rejection for the risk-control audit.
type requestFilterHit struct {
	group   string
	model   string
	excerpt string
	matches []service.SensitiveWordMatch
}

func (hit *requestFilterHit) matchedKeywords() []string {
	words := make([]string, len(hit.matches))
	for i, match := range hit.matches {
		words[i] = match.Word
	}
	return words
}

func (hit *requestFilterHit) record(c *gin.Context) {
	matchedWords, _ := common.Marshal(hit.matchedKeywords())
	matchLocations := []byte("[]")
	if len(hit.matches) > 0 {
		matchLocations, _ = common.Marshal(hit.matches)
	}
	service.RecordSensitiveWordHit(c, &relaycommon.RelayInfo{
		UserId:          c.GetInt("id"),
		TokenId:         c.GetInt("token_id"),
		OriginModelName: hit.model,
		RequestId:       c.GetString(common.RequestIdKey),
	}, &model.SensitiveWordViolation{
		GroupName:      hit.group,
		RequestContent: hit.excerpt,
		MatchedWords:   string(matchedWords),
		MatchLocations: string(matchLocations),
	})
}

// requestFilterKeywordExcerpt uses the matcher offsets to keep the first hit
// in the excerpt and highlight any other hits that fit in the same window.
func requestFilterKeywordExcerpt(text string, matches []jsplugin.KeywordMatch) (string, []service.SensitiveWordMatch) {
	text = strings.Map(func(char rune) rune {
		if char == 0 {
			return utf8.RuneError
		}
		return char
	}, text)
	startByte, endByte := 0, len(text)
	prefix, suffix := "", ""
	if len(text) > service.SensitiveWordExcerptLimit {
		first := matches[0].Start
		for _, match := range matches[1:] {
			first = min(first, match.Start)
		}
		focus := 0
		for offset := range text {
			if first == 0 {
				focus = offset
				break
			}
			first--
		}
		startByte = max(0, focus-512)
		for !utf8.RuneStart(text[startByte]) {
			startByte++
		}
		if startByte > 0 {
			prefix = requestFilterExcerptElision
		}
		endByte = min(len(text), startByte+service.SensitiveWordExcerptLimit-len(prefix)-len(requestFilterExcerptElision))
		if endByte < len(text) {
			for !utf8.RuneStart(text[endByte]) {
				endByte--
			}
			suffix = requestFilterExcerptElision
		}
	}
	body := text[startByte:endByte]
	startRune := utf8.RuneCountInString(text[:startByte])
	bodyRunes := utf8.RuneCountInString(body)
	prefixRunes := utf8.RuneCountInString(prefix)
	locations := make([]service.SensitiveWordMatch, 0, len(matches))
	// The encoded location list also bounds the smaller word list. Reserve
	// the surrounding brackets and leave room for separators.
	remainingBytes := (1 << 16) - 3 // MySQL TEXT byte limit minus the brackets.
	for _, match := range matches {
		if len(match.Word) > remainingBytes {
			continue
		}
		start := match.Start - startRune
		if start < 0 || start+utf8.RuneCountInString(match.Word) > bodyRunes {
			start = -1
		} else {
			start += prefixRunes
		}
		location := service.SensitiveWordMatch{Word: match.Word, Start: start}
		encoded, _ := common.Marshal(location)
		if size := len(encoded) + 1; size <= remainingBytes {
			locations = append(locations, location)
			remainingBytes -= size
		}
	}
	return prefix + body + suffix, locations
}

// requestFilterRuleKeyword resolves a rejection from a single literal rule.
// An ID shared by multiple rules does not identify which one matched.
func requestFilterRuleKeyword(config []byte, ruleID string) string {
	var matched gjson.Result
	for i, rule := range gjson.GetBytes(config, "rules").Array() {
		id := rule.Get("id").Str
		if id == "" {
			id = "rule-" + strconv.Itoa(i+1)
		}
		if id != ruleID || rule.Get("pattern").Str == "" {
			continue
		}
		if matched.Exists() {
			return ""
		}
		matched = rule
	}
	if matched.Get("type").Str == "regex" {
		return ""
	}
	return matched.Get("pattern").Str
}

// requestFilterExcerpt reads the text from the checked view, where inline
// media is already replaced. Documents read by the hook take precedence:
// the filter only reads them when the request text itself passed.
func requestFilterExcerpt(view []byte, documents []string) string {
	sink := textSink{max: service.SensitiveWordExcerptLimit}
	for _, document := range documents {
		sink.newline()
		if !sink.write("[document]\n") || !sink.write(strings.ReplaceAll(document, "\x00", "")) {
			break
		}
	}
	if !sink.truncated {
		collectFilterText(&sink, gjson.ParseBytes(view), 0)
	}
	if sink.truncated {
		sink.text.WriteString(requestFilterExcerptElision)
	}
	excerpt, _ := service.BuildSensitiveWordExcerpt(sink.text.String(), nil, service.SensitiveWordExcerptLimit-len(requestFilterExcerptElision))
	return excerpt
}

// collectFilterText reads selected prompt and tool fields from the checked
// body. The caller supplies only document text read by the filter.
func collectFilterText(sink *textSink, value gjson.Result, depth int) bool {
	if depth >= 16 {
		return true
	}
	if value.Type == gjson.String {
		text := strings.TrimSpace(value.Str)
		if _, inline := parseMediaRef(text); inline || text == "" || strings.HasPrefix(text, "data:") {
			return true
		}
		sink.newline()
		return sink.write(strings.ReplaceAll(text, "\x00", ""))
	}
	if !value.IsArray() && !value.IsObject() || value.Get("thought").Bool() {
		return true
	}
	switch role := value.Get("role").Str; role {
	case "system", "developer", "user", "assistant", "tool", "model":
		sink.newline()
		if !sink.write("[" + role + "]\n") {
			return false
		}
	}
	value.ForEach(func(key, child gjson.Result) bool {
		if key.Type != gjson.String {
			return collectFilterText(sink, child, depth+1)
		}
		switch key.Str {
		case "prompt", "negative_prompt", "negativePrompt", "instructions", "system", "messages", "content", "text",
			"input", "contents", "parts", "systemInstruction", "system_instruction", "query", "documents", "lyrics",
			"gpt_description_prompt", "parameters", "instances", "metadata", "name", "description", "tools", "tool_calls",
			"tool_choice", "function", "custom", "functionCall", "function_call", "functionResponse", "function_response",
			"arguments", "args", "output", "response", "source":
			return collectFilterText(sink, child, depth+1)
		case "data":
			if value.Get("type").Str == "text" {
				return collectFilterText(sink, child, depth+1)
			}
		}
		return true
	})
	return !sink.truncated
}
