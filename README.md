# FitAdapt & Court & Course

Two browser-based workout planners explore how training history and daily feedback can guide the next session.

**[Open FitAdapt · English](https://stevenl0823.github.io/workout-app/)** &nbsp; · &nbsp; **[Open Court & Course · 中文](https://stevenl0823.github.io/workout-app/fitness-planner.html?view=plan)**

## FitAdapt

Start with the daily check-in and adjust energy, soreness, sleep quality, stress and readiness. The planner explains its recommendation using those ratings and recent sessions. Log a workout, then open **Progress** to compare completion rates, sets by muscle group, and energy and soreness over time.

[The English app](index.html) runs in the browser and stores its history locally. Clearing site data removes those records.

## Court & Course

[The Chinese-language planner](fitness-planner.html) combines a weekly schedule with daily adjustments. It uses completed sets and recovery feedback to suggest weights and repetitions. Partially entered sessions and manual targets are preserved when the plan changes.

## Run locally

From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8000
```

Open [FitAdapt](http://localhost:8000/) or [Court & Course](http://localhost:8000/fitness-planner.html?view=plan).

## Check the planning rules

The Node.js tests exercise Court & Course. They cover recovery windows, session history, manual changes and progression rules.

```sh
node --test tests/daily.test.cjs tests/history.test.cjs
```

[Wang (Steven) Liao](https://github.com/stevenl0823) · [Other projects](https://wang-steven-liao-academic.stevenl960823.chatgpt.site/#projects)
