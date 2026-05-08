# Pokemon Behavior and Interaction Ideas

## Goals
- Add personality-driven behavior without heavy AI.
- Keep effects small, readable, and optional.
- Use deterministic choices (seeded by Pokemon uuid) to avoid randomness noise.

## Personality (Fixed Traits)
Generated on capture and never changes.
- Temperament: calm, impulsive, timid, stubborn, curious.
- Bond style: affectionate, independent, loyal.
- Risk profile: cautious, balanced, aggressive.

## Mood (Dynamic State)
Derived from happiness and recent events.
- Irritated: -5% accuracy.
- Sad: -5% evasion.
- Neutral: no modifier.
- Happy: +5% evasion.
- Very happy: +3% crit.

## Deterministic Behavior
- Each Pokemon has a seed based on uuid.
- Behavior checks use seed + turn to pick outcomes.

## Simple Interaction MVP
Single-player, lightweight, optional.
- Actions: talk, feed, play, groom.
- Limits: once per in-game day per Pokemon.
- Effects: +happiness, small mood boost, short text feedback.

## Pokemon x Pokemon Interactions
- Team bonds increase when fighting together.
- Favorite pair gets a tiny passive (e.g., +1% crit when both in team).
- Conflicting temperaments can cause minor mood drops if overused.

## UI Ideas
- Mood badge and short flavor text on Pokemon card.
- Interaction button in Pokemon detail screen.
- Small log in battle: "<Name> is feeling confident."
