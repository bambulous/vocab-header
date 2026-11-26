# Vocab Header: Design

Date: 2026-11-26

## 1. Intent

A classroom vocabulary game for elementary EFL learners (CEFR A1 to A2). Two teams compete. Each team sends one representative to stand in front of the laptop camera. Balls with words fall from the top of the screen. Players move their heads to hit the ball with the correct answer. The game is shown on a projector so the whole class can watch.

The aim is active vocabulary practice, followed by a short learning summary that shows how each word is used in real situations.

## 2. Goals

- Two-player head tracking with one laptop webcam.
- Split screen: left half for the left team, right half for the right team.
- Built-in random question bank. A different set each game.
- Game-show style topic selection.
- End-of-round summary with meaning, example sentence and real-life context for each word.
- One HTML file that opens in Chrome.

## 3. Non-goals

- No teacher editor for custom questions.
- No accounts, saved scores or online leaderboard.
- No sound recording or speech recognition.
- No mobile phone or tablet layout.

## 4. Anti-goals

- Small text or fast balls that elementary learners cannot read in time.
- Tracking that mixes up the two players.
- Any setup that needs installation or a server.

## 5. Constraints

- Runs in Chrome on an ordinary classroom laptop.
- Needs internet on first load to fetch the face tracking library and model.
- Projector display at 16:9. Text must be readable from the back of a classroom.
- Players stand about 1.5 to 2.5 metres from the camera.

## 6. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| MediaPipe Face Landmarker (nose tip) | Fast, accurate for two faces, needs internet for model | Chosen |
| Full-body pose tracking | Allows body gestures later, slower, less precise for head | Rejected |
| Mouse or keyboard only | Reliable, but removes physical activity | Kept only as backup mode |

Delivery: a single HTML file (chosen by the teacher) rather than a hosted link.

## 7. Screens and flow

1. **Title screen.** Game name, camera check button, start button.
2. **Topic screen.** Large topic cards: Sports, Hobbies, Food, Family, School, Daily Routines, Animals, Weather, Mixed. The teacher clicks one.
3. **Camera check.** Live mirrored camera view with two markers. Each player sees a coloured dot on their nose. The game starts when both faces are found.
4. **Game screen.**
   - Question banner across the top, shared by both teams.
   - Left half: Team A (blue). Right half: Team B (orange).
   - Each half shows score, hearts and its own falling balls.
   - Faint mirrored camera feed in the background so players see themselves.
5. **Round summary.** Winner, final scores, then a card for each word shown in the round.

## 8. Game rules

- 10 questions per round, drawn at random from the chosen topic.
- Both teams see the same question at the same time.
- Each half drops 3 balls: 1 correct, 2 wrong. Positions are shuffled.
- Correct hit: +10 points. That team moves to the next question.
- Wrong hit: -1 heart. The ball bursts. The other balls keep falling.
- Missed balls: no penalty. The balls drop again.
- Each team starts with 3 hearts.
- If one team finishes all 10 questions or loses all hearts, that team waits. The round ends when both teams are finished or out of hearts.
- Winner: the team with more points. Tie if equal.
- Ball speed starts slow and rises slightly with each question.

## 9. Head tracking

- MediaPipe Face Landmarker, up to 2 faces, video mode.
- The nose tip position controls a head marker on screen.
- The video is mirrored. The face on the left of the screen belongs to Team A.
- Each face is assigned to a team by its horizontal position. A player is limited to their own half.
- A hit occurs when the head marker overlaps a ball.
- Short smoothing reduces jitter.

## 10. Backup mode

If the camera fails or is blocked, keyboard control is offered:
- Team A: A and D keys.
- Team B: left and right arrow keys.
The head marker moves along a fixed line near the bottom of each half.

## 11. Question bank

- About 100 to 120 items, 12 to 15 per topic.
- Three question types:
  - Gap fill: "I have played in a ........ team." (football / sleep / read)
  - Category: "Select the action that can be done alone." (read / play football / dance with a partner)
  - Meaning: "Which word means 'very big'?" (huge / tiny / quiet)
- Each item stores: topic, question, correct answer, 2 wrong answers, and summary data for the correct word.
- Summary data: simple meaning, example sentence, real-life context label (for example "At a café", "At school").

## 12. Round summary

- Shows every correct-answer word from the questions shown in the round.
- Each card: word, simple meaning, example sentence, context label.
- Marks words that a team answered wrongly, so the teacher can review them.
- Buttons: play again (same topic, new set), choose topic.

## 13. Visual style

- Bright, high-contrast colours suited to children.
- Large rounded font. Ball words at least 28 px on a 1080p screen.
- Team colours: blue (left), orange (right).
- Simple sound effects for correct, wrong and game end, with a mute button.

## 14. Left to the builder

- Exact colours, fonts and animations.
- Ball size and speed values, tuned in testing.
- Writing the question bank content within the rules above.
