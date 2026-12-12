package gamecore

// Movement records a target change at a fixed simulation tick. It never
// carries a client-authoritative score.
type Movement struct {
	ElapsedMS int64   `json:"elapsed_ms"`
	X         float64 `json:"x"`
	Y         float64 `json:"y"`
}
