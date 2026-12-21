"""Project inert JSON primitives into the verified predicate domain.

The host observes a field, its exact built-in type, its magnitude or length
and its spelling among the finite literals. Rattle owns truth, type tests,
identity, comparisons and combinations. Unsupported Python objects take the
original function path without speculative user-defined attribute access.
"""
from __future__ import annotations

from functools import wraps
import inspect


def project(plan, values, dispatch):
    columns, spellings = plan
    missing = object()
    facts = []
    checked = set()
    for index, key, operation in columns:
        value = values[index]
        present = True
        if key is not None:
            if type(value) is not dict:
                return None
            # A dict with user-defined keys could execute code during lookup.
            if index not in checked:
                if not all(type(k) is str for k in value):
                    return None
                checked.add(index)
            value = value.get(key, missing)
            present = value is not missing
            if not present:
                value = None
        kind = type(value)
        if operation == "number":
            if kind is not int and kind is not bool:
                return None
            # Constants are in [0, 2**32 - 3]. Reserve the endpoints for
            # smaller and larger Python integers. A bool compares as 0 or 1.
            magnitude = int(min(abs(value), 2**32 - 1))
            facts.append(dispatch("project_integer_rank", value < 0, magnitude))
        elif operation == "length":
            if not (kind is dict or kind is str or kind is list) or len(value) >= 2**32:
                return None
            facts.append(len(value))
        elif operation == "tag":
            if value is None:
                family = 0
            elif kind is bool:
                family = 1
            elif kind is int:
                family = 2
            elif kind is float:
                family = 3
            elif kind is str:
                family = 4
            elif kind is list:
                family = 5
            elif kind is dict:
                family = 6
            else:
                return None
            extent = len(value) if family >= 4 else int(bool(value))
            if extent >= 2**32:
                return None
            spelling = spellings.get(value, 12) if kind is str else 12
            facts.append(dispatch("project_json_value", present, family, extent, spelling))
        else:
            raise ValueError("unknown field projection")
    return tuple(facts)


def verified(function):
    """Use a compiled return expression on the declared JSON domain."""
    parameters = inspect.signature(function)
    owner = function.__module__ + "." + function.__qualname__

    @wraps(function)
    def invoke(*args, **kwargs):
        from . import decide
        from ._generated import BODY_PLANS

        if kwargs or len(args) != len(parameters.parameters):
            # Delegate invalid calls to preserve Python argument errors.
            try:
                values = parameters.bind(*args, **kwargs).args
            except TypeError:
                return function(*args, **kwargs)
        else:
            values = args
        name, plan = BODY_PLANS[owner]
        facts = project(plan, values, decide)
        if facts is None:
            return function(*args, **kwargs)
        return decide(name, *facts)
    return invoke
