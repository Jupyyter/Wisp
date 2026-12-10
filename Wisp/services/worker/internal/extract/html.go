package extract

import (
	"context"
	"fmt"
	"html"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"

	"wisp/worker/internal/chunk"
)

var (
	reScript   = regexp.MustCompile(`(?is)<(script|style|noscript|svg|template)\b[^>]*>.*?</\s*(script|style|noscript|svg|template)\s*>`)
	reComment  = regexp.MustCompile(`(?s)<!--.*?-->`)
	reHead     = regexp.MustCompile(`(?is)<head\b[^>]*>.*?</head>`)
	reNav      = regexp.MustCompile(`(?is)<(nav|footer|header|aside)\b[^>]*>.*?</\s*(nav|footer|header|aside)\s*>`)
	reBlock    = regexp.MustCompile(`(?i)</?(p|div|br|li|ul|ol|h[1-6]|tr|td|th|table|section|article|blockquote|pre|hr|dd|dt|dl)\b[^>]*>`)
	reTag      = regexp.MustCompile(`(?s)<[^>]+>`)
	reTitle    = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	reMultiNL  = regexp.MustCompile(`\n{3,}`)
	reSpaces   = regexp.MustCompile(`[ \t\r\f\x{00a0}]+`)
	reBlankEnd = regexp.MustCompile(`(?m)[ \t]+$`)
	rePunct    = regexp.MustCompile(` +([.,;:!?)\]])`)
)

var reGoogleDoc = regexp.MustCompile(`^https?://docs\.google\.com/document/(?:u/\d+/)?d/([A-Za-z0-9_-]+)`)

// NormalizeURL rewrites links that do not return their content as HTML into
// an equivalent that does. Today: Google Docs "edit"/"view" links become the
// plain-text export of the same document.
func NormalizeURL(raw string) (normalized string, kind string) {
	if m := reGoogleDoc.FindStringSubmatch(strings.TrimSpace(raw)); m != nil {
		return "https://docs.google.com/document/d/" + m[1] + "/export?format=txt", "google-doc"
	}
	return raw, ""
}

// URL downloads a web page and reduces it to readable text. It is a
// deliberately small "readability-lite": strips scripts/styles/nav/footer,
// keeps block structure as paragraph breaks and decodes entities.
func URL(ctx context.Context, rawURL string) (title string, segments []chunk.Segment, err error) {
	rawURL, kind := NormalizeURL(rawURL)
	client := &http.Client{Timeout: 30 * time.Second}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return "", nil, fmt.Errorf("%w: %v", ErrUnprocessable, err)
	}
	req.Header.Set("User-Agent", "WispBot/1.0 (+https://github.com/wisp) knowledge-base indexer")
	req.Header.Set("Accept", "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5")

	resp, err := client.Do(req)
	if err != nil {
		return "", nil, fmt.Errorf("fetch %s: %w", rawURL, err)
	}
	defer resp.Body.Close()
	if kind == "google-doc" {
		// Private documents answer 401/403/404 or redirect to the Google sign-in page.
		final := resp.Request.URL.Host
		if resp.StatusCode == 401 || resp.StatusCode == 403 || resp.StatusCode == 404 || strings.Contains(final, "accounts.google.com") {
			return "", nil, fmt.Errorf("%w: this Google Doc is not public. In Google Docs choose Share → General access → \"Anyone with the link\", or download it as a PDF and upload that", ErrUnprocessable)
		}
	}
	if resp.StatusCode >= 500 {
		return "", nil, fmt.Errorf("fetch %s: HTTP %d", rawURL, resp.StatusCode)
	}
	if resp.StatusCode >= 400 {
		return "", nil, fmt.Errorf("%w: fetch %s: HTTP %d", ErrUnprocessable, rawURL, resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return "", nil, fmt.Errorf("read %s: %w", rawURL, err)
	}

	ct := strings.ToLower(resp.Header.Get("Content-Type"))
	var text string
	if strings.Contains(ct, "text/plain") {
		text = string(body)
	} else {
		title, text = HTMLToText(string(body))
	}
	text = strings.TrimSpace(text)
	if len(text) < 20 {
		return title, nil, fmt.Errorf("%w: page has no readable text", ErrUnprocessable)
	}
	return title, []chunk.Segment{{Text: text}}, nil
}

// HTMLToText strips markup and returns (title, text with paragraph breaks).
func HTMLToText(doc string) (string, string) {
	title := ""
	if m := reTitle.FindStringSubmatch(doc); len(m) > 1 {
		title = strings.TrimSpace(html.UnescapeString(reTag.ReplaceAllString(m[1], "")))
	}
	s := reComment.ReplaceAllString(doc, "")
	s = reHead.ReplaceAllString(s, "")
	s = reScript.ReplaceAllString(s, "")
	s = reNav.ReplaceAllString(s, "")
	s = reBlock.ReplaceAllString(s, "\n\n")
	s = reTag.ReplaceAllString(s, " ")
	s = html.UnescapeString(s)
	s = reSpaces.ReplaceAllString(s, " ")
	s = rePunct.ReplaceAllString(s, "$1") // "days ." -> "days." after inline tags
	s = reBlankEnd.ReplaceAllString(s, "")
	// trim leading spaces on lines
	lines := strings.Split(s, "\n")
	for i, l := range lines {
		lines[i] = strings.TrimSpace(l)
	}
	s = strings.Join(lines, "\n")
	s = reMultiNL.ReplaceAllString(s, "\n\n")
	return title, strings.TrimSpace(s)
}
