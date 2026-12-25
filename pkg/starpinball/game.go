package starpinball

import (
	"crypto/sha256"
	"errors"
	"math"
	"math/rand/v2"
	"slices"

	"github.com/QuantumNous/new-api/pkg/gamecore"
)

const (
	BaseMaxScore     = 8000
	hiddenBonusTotal = 999
	MaxScore         = BaseMaxScore + hiddenBonusTotal
	DurationMS       = 35_000
	directBonus      = 40
	goldBonus        = 200
	stepMS           = 20
	units            = 200
	width            = 720
	height           = 900
	ballRadius       = 10
)

type Point struct {
	X int64 `json:"x"`
	Y int64 `json:"y"`
}

type HiddenStar struct {
	X      int64 `json:"x"`
	Y      int64 `json:"y"`
	Points int   `json:"points"`
}

type HiddenStarHit struct {
	Stage  int `json:"stage"`
	Points int `json:"points"`
}

type ReplayResult struct {
	Score       int
	ElapsedMS   int64
	HiddenScore int
	HiddenHits  []HiddenStarHit
}

type Constellation struct {
	Center   Point    `json:"center"`
	Stars    [5]Point `json:"stars"`
	GoldStar *int     `json:"goldStar,omitempty"`
	Spin     int64    `json:"spin,omitempty"`
	DriftX   int64    `json:"driftX,omitempty"`
}

type Stage struct {
	EndMS       int64           `json:"endMs"`
	LimitMS     int64           `json:"limitMs,omitempty"`
	Value       int             `json:"value"`
	Bonus       int             `json:"bonus"`
	DirectBonus int             `json:"directBonus,omitempty"`
	Groups      []Constellation `json:"groups"`
	Portals     []Point         `json:"portals"`
	HiddenStars []HiddenStar    `json:"hiddenStars,omitempty"`
}

func (stage *Stage) deadline(startMS int64) int64 {
	if stage.LimitMS == 0 {
		return stage.EndMS
	}
	return startMS + stage.LimitMS
}

type Game struct {
	Stages [3]Stage `json:"stages"`
}

func NewGame(seedKey string) *Game {
	seed := sha256.Sum256([]byte(seedKey))
	gold := rand.New(rand.NewChaCha8(seed))
	game := &Game{Stages: [3]Stage{
		{EndMS: 10_000, Value: 60, Bonus: 100, Portals: []Point{}},
		{EndMS: 23_000, Value: 30, Bonus: 110, DirectBonus: directBonus, Portals: []Point{{88, 426}, {628, 295}}},
		{EndMS: DurationMS, Value: 40, Bonus: 150, DirectBonus: directBonus, Portals: []Point{{72, 452}, {648, 135}, {648, 653}, {72, 267}}},
	}}
	layouts := [3][2][]Point{
		{{{220, 196}, {364, 177}, {355, 554}, {499, 575}},
			{{344, 194}, {488, 213}, {219, 529}, {360, 559}}},
		{{{210, 211}, {354, 189}, {498, 211}, {304, 579}, {448, 567}},
			{{266, 196}, {410, 172}, {214, 559}, {358, 543}, {502, 559}}},
		{{{206, 161}, {387, 147}, {513, 271}, {481, 421}, {306, 461}, {352, 610}},
			{{212, 184}, {393, 170}, {514, 292}, {329, 332}, {241, 481}, {377, 612}}},
	}
	shapes := [][5]Point{
		{{0, -65}, {63, -14}, {39, 51}, {-36, 55}, {-64, -9}},
		{{-26, -62}, {39, -46}, {66, 7}, {8, 64}, {-60, 25}},
		{{-52, -37}, {17, -64}, {59, -9}, {30, 58}, {-62, 26}},
	}
	var previousEndMS int64
	for index := range game.Stages {
		stage := &game.Stages[index]
		stage.LimitMS = stage.EndMS - previousEndMS
		previousEndMS = stage.EndMS
		variant := seed[index]
		shift := int64(seed[3+index]%55) - 27
		centers := layouts[index][variant%2]
		goldCount := 3
		if index == 0 {
			goldCount = 2
		}
		goldGroups := gold.Perm(len(centers))[:goldCount]
		for groupIndex, center := range centers {
			center.Y += shift
			if variant&2 != 0 {
				center.X = width - center.X
			}
			group := Constellation{Center: center}
			pattern := int(seed[6+index*6+groupIndex])
			if slices.Contains(goldGroups, groupIndex) {
				goldStar := gold.IntN(len(group.Stars))
				group.GoldStar = &goldStar
			}
			if index == 2 {
				group.Spin = int64(29 + pattern%9)
				group.DriftX = 16
			} else if group.GoldStar != nil {
				group.Spin = int64(18 + pattern%7)
			}
			if pattern&1 != 0 {
				group.Spin = -group.Spin
			}
			shape := shapes[pattern%len(shapes)]
			if groupIndex > 0 {
				previous := stage.Groups[groupIndex-1].Center
				dx, dy := float64(previous.X-center.X), float64(previous.Y-center.Y)
				if math.Hypot(dx, dy) <= 150 {
					angle := math.Atan2(dy, dx)
					for starIndex := range shape {
						direction := angle + float64(starIndex)*2*math.Pi/5
						shape[starIndex] = Point{int64(math.Round(66 * math.Cos(direction))), int64(math.Round(66 * math.Sin(direction)))}
					}
				}
			}
			for starIndex, offset := range shape {
				group.Stars[starIndex] = Point{center.X + offset.X, center.Y + offset.Y}
			}
			if groupIndex > 0 {
				previous := &stage.Groups[groupIndex-1]
				for starIndex, star := range previous.Stars {
					dx, dy := star.X-center.X, star.Y-center.Y
					if dx*dx+dy*dy < 102*102 {
						previous.Stars[starIndex] = Point{
							previous.Center.X + (star.X-previous.Center.X)*3/5,
							previous.Center.Y + (star.Y-previous.Center.Y)*3/5,
						}
					}
				}
			}
			stage.Groups = append(stage.Groups, group)
		}
		for portalIndex := range stage.Portals {
			if index == 2 {
				stage.Portals[portalIndex].X += int64(seed[24+portalIndex]%25) - 12
				stage.Portals[portalIndex].Y += int64(seed[28+portalIndex]%85) - 42
			}
			if variant&2 != 0 {
				stage.Portals[portalIndex].X = width - stage.Portals[portalIndex].X
			}
			stage.Portals[portalIndex].Y += shift
		}
		if len(stage.Portals) == 4 && variant&4 != 0 {
			stage.Portals[1], stage.Portals[3] = stage.Portals[3], stage.Portals[1]
		}
	}
	hiddenPoints := [...]int{333, 222, 444}
	for index := range game.Stages {
		hiddenX := int64(48)
		if gold.IntN(2) != 0 {
			hiddenX = width - 48
		}
		game.Stages[index].HiddenStars = []HiddenStar{{X: hiddenX, Y: 48, Points: hiddenPoints[index]}}
	}
	return game
}

func (group Constellation) at(elapsedMS int64) Constellation {
	if group.Spin == 0 {
		return group
	}
	const scale = 10_000
	angle := float64(group.Spin*elapsedMS) * math.Pi / 180_000
	sine := int64(math.Round(math.Sin(angle) * scale))
	cosine := int64(math.Round(math.Cos(angle) * scale))
	origin := group.Center
	group.Center.X += group.DriftX * sine / scale
	for index, star := range group.Stars {
		dx, dy := star.X-origin.X, star.Y-origin.Y
		group.Stars[index] = Point{
			X: group.Center.X + (dx*cosine-dy*sine)/scale,
			Y: group.Center.Y + (dx*sine+dy*cosine)/scale,
		}
	}
	return group
}

type run struct {
	game        *Game
	stage       int
	stageStart  int64
	groups      [6]Constellation
	elapsed     int64
	readyAt     int64
	explodeAt   int64
	position    Point
	velocity    Point
	insideGate  bool
	hits        int
	lit         [6][5]bool
	complete    [6]bool
	cleared     int
	score       int
	hiddenScore int
	hiddenLit   [3]uint64
	hiddenHits  []HiddenStarHit
}

func (game *Game) Replay(movements []gamecore.Movement) (int, int64, error) {
	result, err := game.ReplayDetailed(movements)
	return result.Score, result.ElapsedMS, err
}

func (game *Game) ReplayDetailed(movements []gamecore.Movement) (ReplayResult, error) {
	play := run{game: game}
	deadline := game.Stages[len(game.Stages)-1].EndMS
	previous := int64(-1)
	for _, move := range movements {
		if move.ElapsedMS <= previous || move.ElapsedMS < 0 || move.ElapsedMS >= deadline || move.ElapsedMS%stepMS != 0 {
			return ReplayResult{}, errors.New("invalid pinball timestamp")
		}
		previous = move.ElapsedMS
		play.advance(move.ElapsedMS)
		if play.stage == len(game.Stages) || !play.act(move) {
			return ReplayResult{}, errors.New("invalid pinball action")
		}
	}
	play.advance(deadline)
	visibleScore := min(play.score, BaseMaxScore)
	score := min(visibleScore+play.hiddenScore, MaxScore)
	return ReplayResult{
		Score:       score,
		ElapsedMS:   play.elapsed,
		HiddenScore: score - visibleScore,
		HiddenHits:  play.hiddenHits,
	}, nil
}

func (play *run) act(move gamecore.Movement) bool {
	if play.explodeAt != 0 {
		if move.X != 0 || move.Y != 0 {
			return false
		}
		play.explode()
		play.checkStage()
		return true
	}
	if play.elapsed < play.readyAt || math.Abs(move.X) > 960 || move.X != math.Trunc(move.X) ||
		move.Y != -math.Round(math.Sqrt(1_000_000-move.X*move.X)) {
		return false
	}
	play.position = Point{360 * units, 846 * units}
	play.velocity = Point{int64(move.X), int64(move.Y)}
	play.explodeAt = min(play.elapsed+2400, play.game.Stages[play.stage].deadline(play.stageStart))
	play.insideGate = false
	play.hits = 0
	return true
}

func (play *run) advance(until int64) {
	for play.elapsed < until && play.stage < len(play.game.Stages) {
		stage := &play.game.Stages[play.stage]
		play.elapsed += stepMS
		if play.explodeAt != 0 {
			for index, group := range stage.Groups {
				play.groups[index] = group.at(play.elapsed - play.stageStart)
			}
		}
		for range 4 {
			if play.explodeAt == 0 || play.cleared == len(stage.Groups) {
				break
			}
			play.fly(stage)
		}
		if play.explodeAt != 0 && play.elapsed >= play.explodeAt {
			play.explode()
		}
		play.checkStage()
	}
}

func (play *run) checkStage() {
	stage := &play.game.Stages[play.stage]
	if play.cleared < len(stage.Groups) && play.elapsed < stage.deadline(play.stageStart) {
		return
	}
	if play.explodeAt != 0 {
		play.retireBall()
	}
	play.stage++
	play.stageStart = play.elapsed
	play.lit = [6][5]bool{}
	play.complete = [6]bool{}
	play.cleared = 0
}

func (play *run) retireBall() {
	play.explodeAt = 0
	play.readyAt = play.elapsed + 200
}

func (play *run) explode() {
	radius := [...]int64{48, 72, 100}[min(play.hits, 2)]
	play.illuminate(play.position, radius, false)
	play.retireBall()
}

func (point Point) within(center Point, radius int64) bool {
	dx, dy := point.X*units-center.X, point.Y*units-center.Y
	return dx*dx+dy*dy <= radius*radius*units*units
}

func (play *run) fly(stage *Stage) {
	position, velocity := &play.position, &play.velocity
	position.X += velocity.X
	position.Y += velocity.Y
	if position.X < ballRadius*units || position.X > (width-ballRadius)*units {
		wall := int64(ballRadius * units)
		if position.X > (width-ballRadius)*units {
			wall = (width - ballRadius) * units
		}
		position.X = 2*wall - position.X
		velocity.X = -velocity.X
	}
	if position.Y < ballRadius*units {
		position.Y = 2*ballRadius*units - position.Y
		velocity.Y = -velocity.Y
	}
	if position.Y > (height+ballRadius)*units {
		play.retireBall()
		return
	}
	inside := false
	for index, portal := range stage.Portals {
		if !portal.within(*position, 29) {
			continue
		}
		inside = true
		if !play.insideGate {
			exit := stage.Portals[index^1]
			*position = Point{exit.X * units, exit.Y * units}
		}
		break
	}
	play.insideGate = inside
	play.illuminate(*position, 25, true)
}

func (play *run) illuminate(center Point, radius int64, direct bool) {
	stage := &play.game.Stages[play.stage]
	if direct {
		for index, hidden := range stage.HiddenStars {
			if hidden.Points <= 0 || play.hiddenLit[play.stage]&(1<<index) != 0 {
				continue
			}
			if !(Point{X: hidden.X, Y: hidden.Y}).within(center, radius) {
				continue
			}
			play.hiddenLit[play.stage] |= 1 << index
			play.hiddenScore += hidden.Points
			play.hiddenHits = append(play.hiddenHits, HiddenStarHit{Stage: play.stage + 1, Points: hidden.Points})
		}
	}
	for groupIndex := range stage.Groups {
		if play.complete[groupIndex] {
			continue
		}
		group := &play.groups[groupIndex]
		for starIndex, star := range group.Stars {
			if play.lit[groupIndex][starIndex] || !star.within(center, radius) {
				continue
			}
			play.lit[groupIndex][starIndex] = true
			play.score += stage.Value
			if direct {
				play.hits++
				play.score += stage.DirectBonus
				if group.GoldStar != nil && *group.GoldStar == starIndex {
					play.score += goldBonus
				}
			}
		}
	}
	for index := range stage.Groups {
		if play.complete[index] || play.lit[index] != [5]bool{true, true, true, true, true} {
			continue
		}
		play.complete[index] = true
		play.cleared++
		play.score += stage.Bonus
		origin := play.groups[index].Center
		play.illuminate(Point{origin.X * units, origin.Y * units}, 85, false)
	}
}
