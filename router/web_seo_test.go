package router

import (
	"encoding/xml"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func webSEOTestRouter(t *testing.T, address string) *gin.Engine {
	t.Helper()
	indexPage, err := os.ReadFile("../web/index.html")
	require.NoError(t, err)
	common.OptionMapRWMutex.Lock()
	previousAddress := system_setting.ServerAddress
	system_setting.ServerAddress = address
	common.OptionMapRWMutex.Unlock()
	t.Cleanup(func() {
		common.OptionMapRWMutex.Lock()
		system_setting.ServerAddress = previousAddress
		common.OptionMapRWMutex.Unlock()
	})
	engine := gin.New()
	engine.NoRoute(serveWebPage(indexPage))
	return engine
}

func TestHomepageSEOIsReadableWithoutJavaScript(t *testing.T) {
	engine := webSEOTestRouter(t, "https://AI.Example.com")
	request := httptest.NewRequest(http.MethodGet, "https://alternate.example/?utm_source=community", nil)
	request.Header.Set("X-Forwarded-Host", "alternate.example")
	response := httptest.NewRecorder()
	engine.ServeHTTP(response, request)

	require.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "index, follow", response.Header().Get("X-Robots-Tag"))
	assert.Equal(t, "no-store", response.Header().Get("Cache-Control"))
	body := response.Body.String()
	assert.Contains(t, body, "<title>一梦五千年 - AI 公益站</title>")
	assert.Contains(t, body, "<h1>一梦五千年<span>AI 公益站</span></h1>")
	assert.Contains(t, strings.Join(strings.Fields(body), " "), "公益站，提供大模型 API 接入与在线工具")
	assert.Contains(t, body, "rel=\"canonical\" href=\"https://ai.example.com/\"")
	assert.NotContains(t, body, "alternate.example")

	_, structuredData, found := strings.Cut(body, "<script id=\"site-structured-data\" type=\"application/ld+json\">")
	require.True(t, found)
	structuredData, _, found = strings.Cut(structuredData, "</script>")
	require.True(t, found)
	var website map[string]any
	require.NoError(t, common.UnmarshalJsonStr(structuredData, &website))
	assert.Equal(t, "WebSite", website["@type"])
	assert.Equal(t, "一梦五千年", website["name"])
	assert.Equal(t, "https://ai.example.com/", website["url"])
	assert.Equal(t, "zh-CN", website["inLanguage"])

	request.Header.Set("User-Agent", "Googlebot")
	crawlerResponse := httptest.NewRecorder()
	engine.ServeHTTP(crawlerResponse, request)
	assert.Equal(t, body, crawlerResponse.Body.String())
}

func TestCrawlDiscoveryListsOnlyTheConfiguredHomepage(t *testing.T) {
	engine := webSEOTestRouter(t, "https://ai.example.com/")
	robots := httptest.NewRecorder()
	engine.ServeHTTP(robots, httptest.NewRequest(http.MethodGet, "/robots.txt", nil))
	require.Equal(t, http.StatusOK, robots.Code)
	assert.Equal(t, "text/plain; charset=utf-8", robots.Header().Get("Content-Type"))
	assert.Contains(t, robots.Body.String(), "Allow: /\n")
	assert.Contains(t, robots.Body.String(), "Sitemap: https://ai.example.com/sitemap.xml\n")
	assert.NotContains(t, robots.Body.String(), "Disallow: /api")

	sitemap := httptest.NewRecorder()
	engine.ServeHTTP(sitemap, httptest.NewRequest(http.MethodGet, "/sitemap.xml", nil))
	require.Equal(t, http.StatusOK, sitemap.Code)
	assert.Equal(t, "application/xml; charset=utf-8", sitemap.Header().Get("Content-Type"))
	decoder := xml.NewDecoder(strings.NewReader(sitemap.Body.String()))
	var locations []string
	for {
		token, err := decoder.Token()
		if err == io.EOF {
			break
		}
		require.NoError(t, err)
		if element, ok := token.(xml.StartElement); ok && element.Name.Local == "loc" {
			var location string
			require.NoError(t, decoder.DecodeElement(&location, &element))
			locations = append(locations, location)
		}
	}
	assert.Equal(t, []string{"https://ai.example.com/"}, locations)
}

func TestUnconfiguredPublicSiteURLDoesNotAdvertiseAnInvalidSitemap(t *testing.T) {
	for _, address := range []string{
		"", "http://localhost:3000", "http://127.0.0.1:3000", "http://10.0.0.1",
		"https://user:password@ai.example.com", "https://ai.example.com/console",
		"https://ai.example.com/?tracking=1", "javascript:alert(1)",
	} {
		t.Run(address, func(t *testing.T) {
			engine := webSEOTestRouter(t, address)
			sitemap := httptest.NewRecorder()
			engine.ServeHTTP(sitemap, httptest.NewRequest(http.MethodGet, "/sitemap.xml", nil))
			assert.Equal(t, http.StatusServiceUnavailable, sitemap.Code)
			assert.Equal(t, "3600", sitemap.Header().Get("Retry-After"))

			robots := httptest.NewRecorder()
			engine.ServeHTTP(robots, httptest.NewRequest(http.MethodGet, "/robots.txt", nil))
			assert.Equal(t, http.StatusOK, robots.Code)
			assert.NotContains(t, robots.Body.String(), "Sitemap:")

			homepage := httptest.NewRecorder()
			engine.ServeHTTP(homepage, httptest.NewRequest(http.MethodGet, "/", nil))
			assert.Equal(t, http.StatusOK, homepage.Code)
			assert.NotContains(t, homepage.Body.String(), "rel=\"canonical\"")
			assert.Contains(t, homepage.Body.String(), "<h1>一梦五千年<span>AI 公益站</span></h1>")
		})
	}
}

func TestNonHomepageDocumentsAreExcludedFromTheIndex(t *testing.T) {
	engine := webSEOTestRouter(t, "https://ai.example.com/")
	for _, path := range []string{"/sign-in", "/dashboard", "/about", "/unknown-page"} {
		t.Run(path, func(t *testing.T) {
			response := httptest.NewRecorder()
			engine.ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
			assert.Equal(t, http.StatusOK, response.Code)
			assert.Equal(t, "noindex, follow", response.Header().Get("X-Robots-Tag"))
			assert.Equal(t, "no-store", response.Header().Get("Cache-Control"))
			assert.NotContains(t, response.Body.String(), "rel=\"canonical\"")
			assert.NotContains(t, response.Body.String(), "application/ld+json")
		})
	}

	for _, path := range []string{"/api/missing", "/v1/missing", "/assets/missing.js"} {
		response := httptest.NewRecorder()
		engine.ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
		assert.Equal(t, http.StatusNotFound, response.Code)
		assert.Contains(t, response.Header().Get("Content-Type"), "application/json")
	}
}

func TestCrawlMetadataRefreshesAfterTheSiteURLChanges(t *testing.T) {
	engine := webSEOTestRouter(t, "https://old.example.com")
	common.OptionMapRWMutex.Lock()
	system_setting.ServerAddress = "https://new.example.com"
	common.OptionMapRWMutex.Unlock()

	for _, path := range []string{"/", "/robots.txt", "/sitemap.xml"} {
		response := httptest.NewRecorder()
		engine.ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
		assert.Equal(t, http.StatusOK, response.Code)
		assert.Contains(t, response.Body.String(), "https://new.example.com/")
		assert.NotContains(t, response.Body.String(), "https://old.example.com")
	}
	response := httptest.NewRecorder()
	engine.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/index.html", nil))
	assert.Equal(t, http.StatusMovedPermanently, response.Code)
	assert.Equal(t, "/", response.Header().Get("Location"))
}
