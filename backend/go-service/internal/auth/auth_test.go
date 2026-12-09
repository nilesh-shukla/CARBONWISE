package auth

import (
	"strings"
	"testing"
	"time"

	"github.com/carbonwise/go-service/internal/appconfig"
	"github.com/golang-jwt/jwt/v5"
)

func testManager() *Manager {
	return NewManager(appconfig.Config{JWTSecret: "0123456789abcdef0123456789abcdef", JWTIssuer: "issuer", JWTAudience: "audience", AccessTokenTTL: time.Minute})
}
func TestPasswordHashAndVerify(t *testing.T) {
	hash, e := HashPassword("Correct horse battery staple 9!")
	if e != nil {
		t.Fatal(e)
	}
	if !VerifyPassword(hash, "Correct horse battery staple 9!") {
		t.Fatal("valid password rejected")
	}
	if VerifyPassword(hash, "wrong password value") {
		t.Fatal("wrong password accepted")
	}
}
func TestPasswordPolicy(t *testing.T) {
	valid := []string{"Abcdef1!", "Passw0rd#", "Ünïcødé9?", "Long Passphrase 2026 ok?"}
	for _, p := range valid {
		if e := ValidatePasswordPolicy(p); e != nil {
			t.Errorf("ValidatePasswordPolicy(%q) = %v, want nil", p, e)
		}
	}
	invalid := map[string]string{
		"Abcde1!":                  "at least 8 characters", // 7 chars
		"abcdefg1!":                "an uppercase letter",
		"Abcdefgh!":                "a number",
		"Abcdefgh1":                "a special character",
		"Abcdefg1 ":                "a special character", // whitespace is not special
		"short":                    "at least 8 characters, an uppercase letter, a number, a special character",
		strings.Repeat("Aa1!", 33): "at most 128 bytes",
	}
	for p, want := range invalid {
		e := ValidatePasswordPolicy(p)
		if e == nil || !strings.Contains(e.Error(), want) {
			t.Errorf("ValidatePasswordPolicy(%q) = %v, want error containing %q", p, e, want)
		}
	}
	if _, e := HashPassword("abcdefgh"); e == nil {
		t.Error("HashPassword accepted a password that violates the policy")
	}
}
func TestAccessTokenClaimsAndTampering(t *testing.T) {
	m := testManager()
	token, e := m.Access("user-123")
	if e != nil {
		t.Fatal(e)
	}
	id, e := m.Parse(token)
	if e != nil || id != "user-123" {
		t.Fatalf("Parse() = %q, %v", id, e)
	}
	if _, e = m.Parse(token + "x"); e == nil {
		t.Fatal("tampered token accepted")
	}
}
func TestExpiredAccessTokenIsRejected(t *testing.T) {
	m := testManager()
	claims := jwt.RegisteredClaims{
		Issuer: m.cfg.JWTIssuer, Subject: "user-123", Audience: []string{m.cfg.JWTAudience}, ID: "expired-test",
		IssuedAt: jwt.NewNumericDate(time.Now().Add(-2 * time.Hour)), NotBefore: jwt.NewNumericDate(time.Now().Add(-2 * time.Hour)),
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(-time.Hour)),
	}
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(m.cfg.JWTSecret))
	if err != nil {
		t.Fatal(err)
	}
	if _, err = m.Parse(token); err == nil {
		t.Fatal("expired access token was accepted")
	}
}
func TestRefreshTokenIsRandomAndStoredAsHash(t *testing.T) {
	a, ha, e := NewRefreshToken()
	if e != nil {
		t.Fatal(e)
	}
	b, hb, e := NewRefreshToken()
	if e != nil {
		t.Fatal(e)
	}
	if a == b || ha == hb {
		t.Fatal("refresh token collision")
	}
	if a == ha || ha != HashRefresh(a) {
		t.Fatal("unexpected refresh token hash")
	}
}
