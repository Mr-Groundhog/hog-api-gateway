package router

import (
	"bytes"
	"html"
	"net"
	"net/http"
	"net/url"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

// publicSiteURL uses the configured site address, never a request's Host or
// forwarded headers, so alternate domains cannot change the canonical URL.
func publicSiteURL(address string) string {
	siteURL, err := url.Parse(strings.TrimSpace(address))
	if err != nil || (siteURL.Scheme != "https" && siteURL.Scheme != "http") ||
		siteURL.Hostname() == "" || siteURL.User != nil ||
		(siteURL.Path != "" && siteURL.Path != "/") ||
		siteURL.RawQuery != "" || siteURL.ForceQuery || siteURL.Fragment != "" {
		return ""
	}
	host := strings.ToLower(siteURL.Hostname())
	if host == "localhost" || strings.HasSuffix(host, ".localhost") || strings.HasSuffix(host, ".local") {
		return ""
	}
	if ip := net.ParseIP(host); ip != nil && (ip.IsLoopback() || ip.IsUnspecified() || ip.IsPrivate()) {
		return ""
	}
	siteURL.Host = strings.ToLower(siteURL.Host)
	siteURL.Path = "/"
	siteURL.RawPath = ""
	return siteURL.String()
}

// serveWebPage supplies the SPA document and the site's crawl discovery files.
// Only the public homepage is submitted for indexing in this first SEO batch.
func serveWebPage(indexPage []byte) gin.HandlerFunc {
	return func(c *gin.Context) {
		pathname := c.Request.URL.Path
		if strings.HasPrefix(pathname, "/v1") || strings.HasPrefix(pathname, "/api") || strings.HasPrefix(pathname, "/assets") {
			controller.RelayNotFound(c)
			return
		}
		c.Header("Cache-Control", "no-cache")
		if c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
			c.Header("Allow", "GET, HEAD")
			c.Status(http.StatusMethodNotAllowed)
			return
		}
		if pathname == "/index.html" {
			c.Redirect(http.StatusMovedPermanently, "/")
			return
		}

		common.OptionMapRWMutex.RLock()
		address := system_setting.ServerAddress
		common.OptionMapRWMutex.RUnlock()
		siteURL := publicSiteURL(address)

		if pathname == "/robots.txt" {
			// Rendering the existing SPA still needs /api/status, /api/setup and
			// /api/home_page_content. Do not block the entire /api/ tree here.
			robots := "User-agent: *\nAllow: /\nDisallow: /v1/\nDisallow: /mj/\nDisallow: /pg/\n"
			if siteURL != "" {
				robots += "\nSitemap: " + siteURL + "sitemap.xml\n"
			}
			c.Data(http.StatusOK, "text/plain; charset=utf-8", []byte(robots))
			return
		}
		if pathname == "/sitemap.xml" {
			if siteURL == "" {
				c.Header("Retry-After", "3600")
				c.Data(http.StatusServiceUnavailable, "text/plain; charset=utf-8", []byte("Configure a public Site URL before submitting the sitemap.\n"))
				return
			}
			sitemap := "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" +
				"<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"><url><loc>" +
				html.EscapeString(siteURL) + "</loc></url></urlset>\n"
			c.Data(http.StatusOK, "application/xml; charset=utf-8", []byte(sitemap))
			return
		}

		var head strings.Builder
		if siteURL != "" {
			head.WriteString("<meta name=\"site-url\" content=\"" + html.EscapeString(siteURL) + "\">\n")
		}
		if pathname == "/" {
			c.Header("X-Robots-Tag", "index, follow")
			if siteURL != "" {
				head.WriteString("<link rel=\"canonical\" href=\"" + html.EscapeString(siteURL) + "\">\n")
				head.WriteString("<meta property=\"og:url\" content=\"" + html.EscapeString(siteURL) + "\">\n")
				structuredData, err := common.Marshal(map[string]any{
					"@context":   "https://schema.org",
					"@type":      "WebSite",
					"name":       "一梦五千年",
					"url":        siteURL,
					"inLanguage": "zh-CN",
				})
				if err == nil {
					// common.Marshal's selected codec need not escape HTML. Keep
					// JSON data from closing its containing script element.
					safeJSON := strings.NewReplacer("<", "\\u003c", ">", "\\u003e", "&", "\\u0026").Replace(string(structuredData))
					head.WriteString("<script id=\"site-structured-data\" type=\"application/ld+json\">" + safeJSON + "</script>\n")
				}
			}
		} else {
			// Keep account pages and uncurated SPA fallbacks out of the index.
			// A header also works before JavaScript updates the page's metadata.
			c.Header("X-Robots-Tag", "noindex, follow")
		}
		page := bytes.Replace(indexPage, []byte("</head>"), []byte(head.String()+"</head>"), 1)
		c.Header("Cache-Control", "no-store")
		c.Data(http.StatusOK, "text/html; charset=utf-8", page)
	}
}
