# Worked guides

Choose one example, run it and trace the result back to its input and code.
Each guide explains what its check establishes and shows where it stops.
Start with the [quickstart](../../QUICKSTART.md) if you have not cloned the
repository; read the [project overview](../overview.md) for the wider purpose.

## The proofs

| Guide | What you do | Requirements beyond the clone |
|---|---|---|
| [Read a Rattle contract](read-a-contract.md) | Follow one proved function from the Python that needs it to the Python that runs. | None. |
| [What is proved and what is trusted](what-is-proved.md) | Look up any claim about the proofs, with the file or command that shows it. | Python 3.11+ for most commands; the table says which need more. |
| [Add a contract and rerun the proofs](add-a-contract.md) | Write a contract, prove it, test it and update the explorer. | A Mac with an Apple chip and a copy of Rattle for the proof itself. |

## Worked examples

| Guide | What you do | Requirements beyond the clone |
|---|---|---|
| [Change a workflow without discarding all its work](verification-study.md) | Run the combined experiment, inspect its guarantees and compare the ordinary cache baseline. | Python 3.11+; no model account or prover needed to run. |
| [Repair](repair.md), [Publish](publish.md), [Compatibility](compatibility.md) | Import one operation into your own program. | Python 3.11+; Dafny only to recheck proofs. |
| [Public views](public-views.md) | Change a mixed report and compile its exact public output into a job that receives no private fields. | Python 3.11+; a small fixed text/Boolean language. |
| [Check component replay evidence](verification-study.md#checking-the-component-replay-itself) | Run the catalogue through the shared host and inspect the verified admission rule. | Test extras and native tools for the selected components; see the replay runbook. |
| [Check an agent's completion claims](checking-agent-completion.md) | Create a sample Git repository, run real tests and compare claims about commits, files and test results with what happened. | Python 3.11+, Git and pytest; setup is included. |
| [Change a prompt-injection example](prompt-injection.md) | Inspect a saved record, run its checker and change a permission field to make a check fail. | Python 3.11+; no model account. |
| [Write a client for the component API](frontend-implementation.md) | Load the records without mixing versions, and show what each fact means. The [explorer](../../frontend/README.md) is the worked example. | Python 3.11+ for the API. |
| [Prepare a question for an expert](hypothesis-handoffs.md) | Write down a question, possible answers and observations that could distinguish them; validate the file. | Python 3.11+; no model account. |

For a first look at the proofs, read one contract. For a first example of a check against actual commands, choose completion
claims. For a smaller input you can edit and understand in one sitting, choose
prompt injection. For planning a research conversation, choose the expert
question guide.

## Find more examples

The [examples directory](../../examples/README.md) explains the supplied input
folders. The [component map](../../ORGANS.md) lists all components, their
commands and their stated limits. Some examples run computations or external
tools; others check prepared records. Read the selected component's
requirements before running it.

Save new output under the ignored `.microcosm/` directory. The committed
[recorded results](../../receipts/README.md) document earlier runs;
[fixtures](../../fixtures/README.md) supply cases for repeatable tests.

Return to the [documentation index](../README.md), or see the
[maintainer guides](../maintainers/README.md) when you are ready to change code.
