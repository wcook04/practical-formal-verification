# Read a Rattle contract

This guide follows one contract from the Python that needs it to the Python that
runs. You need no experience of program proofs. The code is quoted from the
repository, and each block names its file. Docstrings are omitted.

A **contract** says what a function must return, whatever it is given. A
**program prover** reads the function and the contract together and accepts them
only if the function always does what the contract says. The prover used here is
called Rattle.

## The question Python asks

One [component](../../paper_modules/finance_forecast_evaluation_spine.md) compares the
errors of two forecasting methods. A forecast is only fair if it was made before the
event, so each one is stored with three dates: its cutoff, which is the last day whose
news the forecaster could use, and the first and last day of the event. Before it
compares any errors, the component looks for forecasts whose dates are wrong. This
contract answers the question
**Which is wrong: a forecast made too late, an event that ends before it starts, or both?**

```python
# src/microcosm_core/organs/finance_forecast_evaluation_spine.py
        cutoff = subject_as_of.toordinal() if subject_as_of is not None else 0
        start = event_start.toordinal() if event_start is not None else 0
        end = event_end.toordinal() if event_end is not None else 0
        if cutoff and start and end and not decide("flag_lookahead_dates", cutoff, start, end):
            continue
        split_findings = decide("forecast_split_finding_code", cutoff, start, end)
        if split_findings in (1, 3):
```

`toordinal()` is Python's own way to turn a date into a whole number: it counts the days
from 1 January of the year 1, so 1 February 2025 is 739,283. A missing date becomes 0.
`decide` calls a proved function by name. The first one called here,
`flag_lookahead_dates`, says whether anything is wrong with a forecast's three dates,
and the program skips the forecast if nothing is. The second is the contract in this
guide. It returns a number from 0 to 3, and the program adds a problem to its list for 1,
another for 2, and both for 3.

## The contract

```text
// formal/rattle/values.rt
fn forecast_split_finding_code(cutoff: u32, start: u32, end: u32) -> u32
    ensures exact { result ≡ ((cond (ltb 0 cutoff && ltb 0 start && leb start cutoff) 1 0) + (cond (ltb 0 start && ltb 0 end && ltb end start) 2 0)) }
    ensures cutoff_diagnostic { (eqb result 1 || eqb result 3) ≡ (ltb 0 cutoff && ltb 0 start && leb start cutoff) }
    ensures end_diagnostic { (eqb result 2 || eqb result 3) ≡ (ltb 0 start && ltb 0 end && ltb end start) }
    ensures diagnostic_code_bound { result ≤ 3 }
```

`u32` is a whole number from 0 to 4,294,967,295. Each `ensures` is a rule about
`result`, the number the function returns. There are four rules, each with a name.

| Rule | In words |
|---|---|
| `exact` | Start from 0. Add 1 if the cutoff is on or after the day the event starts. Add 2 if the event ends before the day it starts. A date that is missing, stored as 0, adds nothing. |
| `cutoff_diagnostic` | The answer is 1 or 3 when the cutoff is on or after the start, and at no other time. |
| `end_diagnostic` | The answer is 2 or 3 when the event ends before it starts, and at no other time. |
| `diagnostic_code_bound` | The answer is never more than 3. |

`exact` alone gives the answer for every input. The other three state facts that the
calling program uses, such as that 1 and 3 both mean a late cutoff. If somebody wrote
`exact` wrongly, one of the others might be false, and the proof would fail.

The notation is small:

| Written | Means |
|---|---|
| `cond t x y` | `x` if `t` is true, otherwise `y` |
| `ltb a b`, `leb a b`, `eqb a b` | is `a` less than `b`, at most `b`, equal to `b`? The answer is true or false. |
| `≡` | is equal to |
| `&&`, `\|\|`, `not` | and, or, not |

### The plain question

Every contract also has a question in everyday words, and the explorer shows it above
the rules. For a true-or-false function, "yes" means that the function returns true.
The questions are in [`core/plain_words.json`](../../core/plain_words.json). They were
written for readers and then compared with the rules. No prover checks the wording.

The question is no part of the proof. It is not given to Rattle, and what was proved is
the `ensures` text. A question can also be less exact than the rule: this one does not say
what happens when a date is missing. If the two disagree, go by the rule.

## The function

The function follows its contract in the same file.

```text
{
    if start == 0 { return 0; }
    if cutoff != 0 && cutoff >= start {
        if end != 0 && end < start { return 3; }
        return 1;
    }
    if end != 0 && end < start { return 2; }
    0
}
```

The last line has no `return`: in Rattle, as in Rust, a function returns the value
of its last line. So it returns 0 when none of the lines above it has returned.

## What the proof adds

Each of the three numbers can be anything from 0 to 4,294,967,295. That makes 2 to the
power 96 combinations, more than 79 billion billion billion. Rattle does not go through
them. It works from the text of the function and shows that the four rules are true for
any three numbers.

The contract also has nine worked examples in
[`values.json`](../../formal/rattle/values.json): three numbers, and the answer the
function must give. Four of them:

| `cutoff` | `start` | `end` | Result | What it stands for |
|---|---|---|---|---|
| 9 | 10 | 10 | 0 | The cutoff is the day before a one-day event. The dates are fine. |
| 10 | 10 | 10 | 1 | The cutoff is the day the event starts. |
| 9 | 10 | 9 | 2 | The event ends the day before it starts. |
| 0 | 10 | 9 | 2 | The cutoff is missing, and the event still ends before it starts. |

Passing every worked example does not make a function right. If line 463 of the file said `end < cutoff` where it
says `end < start`, all nine would still give the right answer. The function would be
wrong for a cutoff of 10 March and an event from 1 February to 1 March.
[How it works](https://wcook04.github.io/practical-formal-verification/explorer/guide#mistake)
has a picture of the dates that go wrong.

Every argument must have a pair of examples in which only that argument changes and
the answer changes with it. The checking script refuses a contract without them.

## The Python that runs

Plectis has to run on computers without Rattle. So a script turns the body of the
proved function into Python, and that is what `decide` calls:

```python
# src/plectis/rattle/_generated.py
def forecast_split_finding_code(cutoff: int, start: int, end: int) -> int:
    if (start == 0):
        return 0
    if ((cutoff != 0) and (cutoff >= start)):
        if ((end != 0) and (end < start)):
            return 3
        return 1
    if ((end != 0) and (end < start)):
        return 2
    return 0
```

Compare it with the Rattle function line by line. The script that writes this Python has
no proof. It is tested, and `make check` confirms that it still produces this file.

```mermaid
flowchart LR
    caller["Python in the component<br/>reads three dates<br/>(tested)"]
    contract["Rattle function<br/>and its contract<br/>(proved)"]
    generated["Generated Python<br/>(tested)"]
    library["Compiled library<br/>(tested)"]
    contract -->|"script"| generated
    contract -->|"Rattle's compiler,<br/>on a Mac with an Apple chip"| library
    caller -->|"decide(...)"| generated
    caller -.->|"used instead,<br/>if you build it"| library
```

## Try it

From the root of a clone, with Python 3.11 or newer:

```sh
PYTHONPATH=src python3 -c '
from plectis.rattle import decide
from datetime import date
day = lambda *d: date(*d).toordinal()
print(decide("forecast_split_finding_code", day(2025, 1, 1), day(2025, 2, 1), day(2025, 3, 1)))
print(decide("forecast_split_finding_code", day(2025, 3, 10), day(2025, 2, 1), day(2025, 3, 1)))'
```

It prints `0` and `1`: the dates of the first forecast are fine, and the second was made
after its event had ended.

On its [page in the explorer](https://wcook04.github.io/practical-formal-verification/explorer/contracts/forecast_split_finding_code)
you can change the three numbers and see which line of the function returns. The
explorer works that out in your browser. The proof was done beforehand.

## What this proof does not cover

- The Python that reads the dates from a file and turns them into numbers.
- The Python that adds a problem to the list for each answer.
- Everything the component does with the forecast errors afterwards.

All three have tests and no proof. Whether a forecast made on the day its event starts
should count as too late is a question for a person: the rule here says that it does.

Next: [what is proved and what is trusted](what-is-proved.md) across all 877
contracts, or [add a contract and rerun the proofs](add-a-contract.md).
