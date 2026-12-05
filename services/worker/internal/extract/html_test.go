package extract

import (
	"strings"
	"testing"
)

func TestHTMLToText(t *testing.T) {
	doc := `<!doctype html><html><head><title>Help &amp; FAQ</title><style>p{color:red}</style></head>
<body><nav>Home | Pricing</nav>
<h1>Refund policy</h1>
<p>We refund within <b>14 days</b>.<br>No questions asked.</p>
<script>alert("x")</script>
<ul><li>Item one</li><li>Item &quot;two&quot;</li></ul>
<footer>© 2026 Example</footer></body></html>`

	title, text := HTMLToText(doc)
	if title != "Help & FAQ" {
		t.Errorf("title = %q", title)
	}
	for _, want := range []string{"Refund policy", "We refund within 14 days.", "No questions asked.", "Item one", `Item "two"`} {
		if !strings.Contains(text, want) {
			t.Errorf("text missing %q:\n%s", want, text)
		}
	}
	for _, unwanted := range []string{"alert", "color:red", "Pricing", "© 2026"} {
		if strings.Contains(text, unwanted) {
			t.Errorf("text should not contain %q:\n%s", unwanted, text)
		}
	}
	if !strings.Contains(text, "Refund policy\n\n") {
		t.Errorf("expected paragraph break after heading:\n%q", text)
	}
}

func TestNormalizeURLGoogleDocs(t *testing.T) {
	cases := map[string]string{
		"https://docs.google.com/document/d/1O9QvOcLgd6C83lVW_abc-123/edit?tab=t.0":      "https://docs.google.com/document/d/1O9QvOcLgd6C83lVW_abc-123/export?format=txt",
		"https://docs.google.com/document/d/1O9QvOcLgd6C83lVW_abc-123/":                  "https://docs.google.com/document/d/1O9QvOcLgd6C83lVW_abc-123/export?format=txt",
		"https://docs.google.com/document/u/0/d/1O9QvOcLgd6C83lVW_abc-123/view":          "https://docs.google.com/document/d/1O9QvOcLgd6C83lVW_abc-123/export?format=txt",
		"https://docs.google.com/document/d/1O9QvOcLgd6C83lVW_abc-123/export?format=txt": "https://docs.google.com/document/d/1O9QvOcLgd6C83lVW_abc-123/export?format=txt",
	}
	for in, want := range cases {
		got, kind := NormalizeURL(in)
		if got != want || kind != "google-doc" {
			t.Errorf("NormalizeURL(%q) = %q (%s), want %q", in, got, kind, want)
		}
	}
	for _, in := range []string{"https://example.com/docs/faq", "https://docs.google.com/spreadsheets/d/abc/edit"} {
		if got, kind := NormalizeURL(in); got != in || kind != "" {
			t.Errorf("NormalizeURL(%q) should be unchanged, got %q (%s)", in, got, kind)
		}
	}
}
