package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"
)

// The case document the page shares, mirrored from core/src/share.ts
// (checkShared). It holds the inputs only: a URL, the redacted response
// headers, the resource kind and the visit scenario. Whoever opens the link
// runs the analysis again. The server checks shape and limits, refuses
// headers that still carry credentials or cookie values, and stores the
// re-encoded struct, so a stored document holds only these fields.

const (
	maxTitle       = 120
	maxURL         = 2000
	maxHeaders     = 8000
	maxHeaderLines = 80
	maxVisits      = 40
	horizon        = 2 * 365 * 86_400
	redacted       = "<redacted>"
)

var (
	kinds          = map[string]bool{"document": true, "fingerprinted": true, "asset": true, "api": true, "personal": true}
	credentialLine = regexp.MustCompile(`(?i)^(cookie|authorization|proxy-authorization)\s*:`)
	setCookieLine  = regexp.MustCompile(`(?i)^set-cookie\s*:`)
	redactedCookie = regexp.MustCompile(`(?i)^set-cookie\s*:\s*[^=;]+=` + regexp.QuoteMeta(redacted) + `(;|$)`)
)

type Visit struct {
	At  int    `json:"at"`
	Who string `json:"who"`
}

type Outage struct {
	From int `json:"from"`
	To   int `json:"to"`
}

type Scenario struct {
	Visits   []Visit `json:"visits"`
	DeployAt *int    `json:"deployAt"`
	Outage   *Outage `json:"outage"`
}

type Case struct {
	V             int      `json:"v"`
	Title         string   `json:"title"`
	URL           string   `json:"url"`
	Kind          string   `json:"kind"`
	Headers       string   `json:"headers"`
	Scenario      Scenario `json:"scenario"`
	Authorization bool     `json:"authorization"`
}

var errBadCase = errors.New("bad case")

func bad(format string, a ...any) error {
	return fmt.Errorf("%w: %s", errBadCase, fmt.Sprintf(format, a...))
}

// length counts UTF-16 code units, as JavaScript's String.length does, so the
// limits here match the page's.
func length(s string) int {
	n := 0
	for _, r := range s {
		if r > 0xffff {
			n += 2
		} else {
			n++
		}
	}
	return n
}

func printable(s string, max int) bool {
	if !utf8.ValidString(s) || length(s) > max {
		return false
	}
	for _, r := range s {
		if r < 0x20 && r != '\t' {
			return false
		}
	}
	return true
}

func inRange(n int) bool { return n >= 0 && n <= horizon }

// decodeCase parses and checks a request body, returning the canonical
// encoding to store.
func decodeCase(body []byte) ([]byte, error) {
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	var c Case
	if err := dec.Decode(&c); err != nil {
		return nil, bad("not a Freshness case")
	}
	if dec.More() {
		return nil, bad("trailing data after the case")
	}
	if err := c.check(); err != nil {
		return nil, err
	}
	return json.Marshal(c)
}

func (c *Case) check() error {
	if c.V != 1 {
		return bad("unknown case version")
	}
	if !printable(c.Title, maxTitle) {
		return bad("the title is too long or has control characters")
	}
	if c.URL == "" || !printable(c.URL, maxURL) {
		return bad("the URL is missing or too long")
	}
	if !kinds[c.Kind] {
		return bad("unknown kind")
	}
	if !utf8.ValidString(c.Headers) || length(c.Headers) > maxHeaders {
		return bad("the headers are too long")
	}
	lines := strings.Split(c.Headers, "\n")
	if len(lines) > maxHeaderLines {
		return bad("too many header lines")
	}
	for _, line := range lines {
		if !printable(line, maxHeaders) {
			return bad("the headers have control characters")
		}
		if credentialLine.MatchString(line) {
			return bad("the headers carry credentials; remove Cookie and Authorization")
		}
		if setCookieLine.MatchString(line) && !redactedCookie.MatchString(line) {
			return bad("a cookie value is not redacted")
		}
	}
	s := &c.Scenario
	if len(s.Visits) == 0 || len(s.Visits) > maxVisits {
		return bad("a case has between 1 and %d visits", maxVisits)
	}
	for _, v := range s.Visits {
		if !inRange(v.At) || (v.Who != "A" && v.Who != "B") {
			return bad("a visit is out of range")
		}
	}
	if s.DeployAt != nil && !inRange(*s.DeployAt) {
		return bad("the deploy time is out of range")
	}
	if o := s.Outage; o != nil && (!inRange(o.From) || !inRange(o.To) || o.To <= o.From) {
		return bad("the outage is out of range")
	}
	return nil
}
