# Read a Rattle contract

This guide follows one contract from the Python that needs it to the Python that
runs. You need no experience of program proofs. The code is quoted from the
repository, and each block names its file. Docstrings are omitted.

A **contract** says what a function must return, whatever it is given. A
**program prover** reads the function and the contract together and accepts them
only if the function always does what the contract says. The prover used here is
called Rattle.

## The question Python asks

This contract answers the question **How far apart are two times of day?** For 23:50
and 00:10 the answer is 20 minutes, although the two clock times are 1,420 minutes
apart if you subtract them.

One [component](../../paper_modules/batch11_saturation_engines_capsule.md) scores
earlier runs of a data feed, and a run made near the opening or closing of the New
York stock market scores higher. So it needs the distance between two times of day.
Each time is a count of minutes since midnight, from 0 to 1,439.

```python
# src/microcosm_core/organs/batch11_saturation_engines_capsule.py
def _circular_distance_minutes(a: int, b: int) -> int:
    if is_u32(a) and is_u32(b) and a < 1440 and b < 1440:
        return decide("affinity_clock_distance", a, b)
    diff = abs(a - b)
    return min(diff, 1440 - diff)
```

`decide` calls a proved function by name. The last two lines are ordinary Python.
They run only when an argument is no time of day, such as a negative number, a
fraction or 1,500. They have tests and no proof, and their answer can differ from the
contract's. For 1,500 and 3 these lines give -57, and the contract gives 0.

## The contract

```text
// formal/rattle/values.rt
fn affinity_clock_distance(a: u32, b: u32) -> u32
    ensures exact {
        result ≡ cond (ltb a 1440 && ltb b 1440)
            (cond (leb a b)
                (cond (leb (b - a) 720) (b - a) (1440 - (b - a)))
                (cond (leb (a - b) 720) (a - b) (1440 - (a - b))))
            0
    }
    ensures bounded { result ≤ 720 }
    ensures coincidence { (eqb result 0) ≡ ((not (ltb a 1440)) || (not (ltb b 1440)) || eqb a b) }
```

`u32` is a whole number from 0 to 4,294,967,295. Each `ensures` is a rule about
`result`, the number the function returns. There are three rules, each with a name.

| Rule | In words |
|---|---|
| `exact` | If both numbers are times of day, take the later minus the earlier. If that is 720 or less, it is the answer. Otherwise go round the other way: 1,440 minus it. If either number is 1,440 or more, the answer is 0. |
| `bounded` | The answer is never more than 720 minutes, which is twelve hours. |
| `coincidence` | The answer is 0 when the two times are the same or one of them is no time of day, and in no other case. |

`exact` alone settles the answer for every input. The other two are facts a person
would expect of a distance round a clock. If `exact` had a slip in it, one of them
might be false, and the proof would fail.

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

The question is no part of the proof. Rattle never reads it, and what was proved is the
`ensures` text. A question can also be less exact than the rule: this one does not say
that 1,440 or more gives 0. If the two disagree, the rule is what holds.

## The function

The function follows its contract in the same file.

```text
{
    if a >= 1440 || b >= 1440 { return 0; }
    if a <= b {
        if b - a <= 720 { return b - a; }
        return 1440 - (b - a);
    }
    if a - b <= 720 { return a - b; }
    1440 - (a - b)
}
```

The last line has no `return`: in Rattle, as in Rust, a function returns the value
of its last line. `u32` has no negative numbers, so `b - a` is allowed only where
`b` is at least `a`. Rattle has to prove that at each subtraction too.

## What the proof adds

There are 4,294,967,296 choices for `a` and as many for `b`, which makes more than
18 million million million pairs. Rattle does not go through them. It works from the
text of the function and shows that the three rules hold for any `a` and `b`.

The contract also has nine worked examples in
[`values.json`](../../formal/rattle/values.json), chosen for its edges. Three of them:

| `a` | `b` | Result | Why it is there |
|---|---|---|---|
| 0 | 721 | 719 | One minute past half a day, so the short way round is the other way. |
| 1439 | 1 | 2 | 23:59 to 00:01, across midnight. |
| 1440 | 0 | 0 | 1,440 is no time of day. |

Every argument must have a pair of examples in which only that argument changes and
the answer changes with it. The checking script refuses a contract without them.

## The Python that runs

Plectis has to run on computers without Rattle. So a script turns the body of the
proved function into Python, and that is what `decide` calls:

```python
# src/plectis/rattle/_generated.py
def affinity_clock_distance(a: int, b: int) -> int:
    if ((a >= 1440) or (b >= 1440)):
        return 0
    if (a <= b):
        if (_checked_u32(b - a) <= 720):
            return _checked_u32(b - a)
        return _checked_u32(1440 - _checked_u32(b - a))
    if (_checked_u32(a - b) <= 720):
        return _checked_u32(a - b)
    return _checked_u32(1440 - _checked_u32(a - b))
```

Compare it with the Rattle function line by line. `_checked_u32` raises an error if
a number leaves the `u32` range, which the proof says cannot happen here. The script
that writes this Python has no proof. It is tested, and `make check` confirms that
it still produces this file.

```mermaid
flowchart LR
    caller["Python in the component<br/>reads two times<br/>(tested)"]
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
print(decide("affinity_clock_distance", 23*60 + 50, 10))
print(decide("affinity_clock_distance", 0, 721))'
```

It prints `20` and `719`.

On its [page in the explorer](https://wcook04.github.io/practical-formal-verification/explorer/contracts/affinity_clock_distance)
you can change `a` and `b` and see which line of the function returns. The
explorer works that out in your browser. The proof was done beforehand.

## What this contract leaves to Python

- Turning a timestamp into minutes in New York time.
- The two ordinary lines for numbers that are no time of day.
- Everything done with the distance afterwards, including the score.

So the distance is proved, and the score is tested. Whether nearness to the market's
opening is a good reason to score a run higher is a question for a person.

Next: [what is proved and what is trusted](what-is-proved.md) across all 877
contracts, or [add a contract and rerun the proofs](add-a-contract.md).
