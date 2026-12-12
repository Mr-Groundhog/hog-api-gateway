package starpinball

import (
	"crypto/sha256"
	"errors"
	"math"

	"github.com/QuantumNous/new-api/pkg/gamecore"
)

const (
	MaxScore   = 8000
	DurationMS = 50_000
	stepMS     = 20
	units      = 200
	width      = 720
	height     = 900
	ballRadius = 10
)

type Point struct {
	X int64 `json:"x"`
	Y int64 `json:"y"`
}

type Constellation struct {
	Center Point    `json:"center"`
	Stars  [5]Point `json:"stars"`
}

type Stage struct {
	EndMS   int64           `json:"endMs"`
	Value   int             `json:"value"`
	Bonus   int             `json:"bonus"`
	Groups  []Constellation `json:"groups"`
	Portals []Point         `json:"portals"`
}

type Game struct {
	Stages [3]Stage `json:"stages"`
}

func NewGame(gameDay string) *Game {
	seed := sha256.Sum256([]byte(gameDay))
	game := &Game{Stages: [3]Stage{
		{EndMS: 14_000, Value: 60, Bonus: 100, Portals: []Point{}},
		{EndMS: 30_000, Value: 80, Bonus: 100, Portals: []Point{{88, 426}, {628, 295}}},
		{EndMS: DurationMS, Value: 100, Bonus: 150, Portals: []Point{{86, 452}, {627, 117}, {614, 653}, {102, 267}}},
	}}
	layouts := [3][2][]Point{
		{{{220, 196}, {364, 177}, {355, 554}, {499, 575}},
			{{344, 194}, {488, 213}, {219, 529}, {360, 559}}},
		{{{210, 211}, {354, 189}, {498, 211}, {304, 579}, {448, 567}},
			{{266, 196}, {410, 172}, {214, 559}, {358, 543}, {502, 559}}},
		{{{204, 161}, {348, 147}, {483, 202}, {484, 349}, {390, 461}, {352, 602}},
			{{228, 185}, {372, 170}, {462, 286}, {321, 332}, {307, 479}, {364, 614}}},
	}
	shapes := [][5]Point{
		{{0, -65}, {63, -14}, {39, 51}, {-36, 55}, {-64, -9}},
		{{-26, -62}, {39, -46}, {66, 7}, {8, 64}, {-60, 25}},
		{{-52, -37}, {17, -64}, {59, -9}, {30, 58}, {-62, 26}},
	}
	for index := range game.Stages {
		stage := &game.Stages[index]
		variant := seed[index]
		shift := int64(seed[3+index]%55) - 27
		for groupIndex, center := range layouts[index][variant%2] {
			center.Y += shift
			if variant&2 != 0 {
				center.X = width - center.X
			}
			group := Constellation{Center: center}
			shape := shapes[int(seed[6+index*6+groupIndex])%len(shapes)]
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
			if variant&2 != 0 {
				stage.Portals[portalIndex].X = width - stage.Portals[portalIndex].X
			}
			stage.Portals[portalIndex].Y += shift
		}
		if len(stage.Portals) == 4 && variant&4 != 0 {
			stage.Portals[1], stage.Portals[3] = stage.Portals[3], stage.Portals[1]
		}
	}
	return game
}

type run struct {
	game       *Game
	stage      int
	elapsed    int64
	readyAt    int64
	explodeAt  int64
	position   Point
	velocity   Point
	insideGate bool
	hits       int
	lit        [6][5]bool
	complete   [6]bool
	cleared    int
	score      int
}

func (game *Game) Replay(movements []gamecore.Movement) (int, int64, error) {
	play := run{game: game}
	previous := int64(-1)
	for _, move := range movements {
		if move.ElapsedMS <= previous || move.ElapsedMS < 0 || move.ElapsedMS >= DurationMS || move.ElapsedMS%stepMS != 0 {
			return 0, 0, errors.New("invalid pinball timestamp")
		}
		previous = move.ElapsedMS
		play.advance(move.ElapsedMS)
		if play.stage == len(game.Stages) || !play.act(move) {
			return 0, 0, errors.New("invalid pinball action")
		}
	}
	play.advance(DurationMS)
	return play.score, play.elapsed, nil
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
	play.explodeAt = play.elapsed + 2400
	play.insideGate = false
	play.hits = 0
	return true
}

func (play *run) advance(until int64) {
	for play.elapsed < until && play.stage < len(play.game.Stages) {
		stage := &play.game.Stages[play.stage]
		play.elapsed += stepMS
		for range 4 {
			if play.explodeAt == 0 || play.cleared == len(stage.Groups) {
				break
			}
			play.fly(stage)
		}
		if play.explodeAt != 0 && (play.elapsed >= play.explodeAt || play.elapsed == stage.EndMS) {
			play.explode()
		}
		play.checkStage()
	}
}

func (play *run) checkStage() {
	stage := &play.game.Stages[play.stage]
	if play.cleared < len(stage.Groups) && play.elapsed < stage.EndMS {
		return
	}
	if play.explodeAt != 0 {
		play.retireBall()
	}
	play.stage++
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
	for groupIndex, group := range stage.Groups {
		if play.complete[groupIndex] {
			continue
		}
		for starIndex, star := range group.Stars {
			if play.lit[groupIndex][starIndex] || !star.within(center, radius) {
				continue
			}
			play.lit[groupIndex][starIndex] = true
			play.score += stage.Value
			if direct {
				play.hits++
			}
		}
	}
	for index, group := range stage.Groups {
		if play.complete[index] || play.lit[index] != [5]bool{true, true, true, true, true} {
			continue
		}
		play.complete[index] = true
		play.cleared++
		play.score += stage.Bonus
		play.illuminate(Point{group.Center.X * units, group.Center.Y * units}, 85, false)
	}
}
