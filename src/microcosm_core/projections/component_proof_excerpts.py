"""Build bounded, hash-bound public Dafny declaration and mutation excerpts.

This module reads only the formal component sources named by retained metadata.
It never runs a prover. Declaration names are not retained verification-task names.
"""
from __future__ import annotations

import difflib
import hashlib
import json
from pathlib import Path
import posixpath
import re

MAX_SOURCE_BYTES = 128 * 1024
MAX_EXCERPT_BYTES = 24 * 1024
MAX_EXCERPT_LINES = 300
MAX_ENRICHMENT_BYTES = 160 * 1024
MAX_EXCERPTS = 32
MAX_CHANGED_LINES = 64
# Statements that the proof pages quote beside the entry theorems.
QUOTED = {'sandbox_policy': ('ReturnedVerdictExact',)}
QUOTED_IN_CORES = {'compatibility': ('formal/compatibility/Compatibility.dfy#AcceptedRelationPreservesAllFiniteTraces',)}
_ID = re.compile(r"[a-z][a-z0-9_]*\Z")
_DECL = re.compile(r"(?m)^[ \t]*(?:(?:ghost|static|opaque)\s+)*(function|predicate|lemma|method)\s+(?:\{:[^}]*\}\s*)*([A-Za-z_][A-Za-z_0-9]*)\b")


def _bound_read(root: Path, ref: str, digest: str) -> str:
    parts = ref.split('/')
    # formal/components/<slug>/[negative/]X.dfy or formal/<workflow>/[negative/]X.dfy
    depth = 3 if parts[:2] == ['formal', 'components'] else 2
    if (parts[0] != 'formal' or len(parts) not in (depth + 1, depth + 2)
            or not _ID.fullmatch(parts[depth - 1]) or any(p in ('', '.', '..') for p in parts)
            or (len(parts) == depth + 2 and parts[depth] != 'negative')
            or not re.fullmatch(r'[A-Za-z][A-Za-z_0-9]*\.dfy', parts[-1])):
        raise ValueError('invalid public Dafny source reference')
    path = root.joinpath(*parts)
    current = root
    for part in parts:
        current = current / part
        if current.is_symlink():
            raise ValueError('Dafny source must not use symlinks')
    if not path.is_file() or path.stat().st_size > MAX_SOURCE_BYTES:
        raise ValueError('missing or oversized Dafny source')
    data = path.read_bytes()
    if len(data) > MAX_SOURCE_BYTES or hashlib.sha256(data).hexdigest() != digest:
        raise ValueError('stale Dafny source hash')
    return data.decode('utf-8')


def _mask(text: str) -> str:
    """Hide comments and strings without changing offsets or line numbers."""
    chars = list(text)
    i, depth = 0, 0
    while i < len(text):
        start = i
        if text.startswith('//', i):
            end = text.find('\n', i)
            i = len(text) if end < 0 else end
        elif text.startswith('/*', i):
            depth, i = 1, i + 2
            while i < len(text) and depth:
                if text.startswith('/*', i):
                    depth, i = depth + 1, i + 2
                elif text.startswith('*/', i):
                    depth, i = depth - 1, i + 2
                else:
                    i += 1
            if depth:
                raise ValueError('unterminated Dafny comment')
        elif text[i] == '"':
            i += 1
            while i < len(text):
                if text[i] == '\\':
                    i += 2
                elif text[i] == '"':
                    i += 1
                    break
                else:
                    i += 1
            else:
                raise ValueError('unterminated Dafny string')
        else:
            i += 1
            continue
        for j in range(start, min(i, len(chars))):
            if chars[j] not in '\r\n':
                chars[j] = ' '
    return ''.join(chars)


def _excerpts(source: str, source_ref: str, digest: str, refs: list[str]) -> list[dict]:
    if not refs or len(refs) > MAX_EXCERPTS or len(refs) != len(set(refs)):
        raise ValueError('invalid declaration reference count')
    masked = _mask(source)
    declarations = list(_DECL.finditer(masked))
    lines = source.splitlines(keepends=True)
    result = []
    for ref in refs:
        prefix, separator, name = ref.partition('#')
        matches = [m for m in declarations if m.group(2) == name]
        if prefix != source_ref or separator != '#' or len(matches) != 1:
            raise ValueError('missing or ambiguous Dafny declaration')
        match = matches[0]
        # End at the next declaration (or the module end), then locate the final
        # balanced declaration brace. Earlier braces may be set literals in a
        # requires/ensures clause; their balanced pairs do not end the member.
        next_start = next((m.start() for m in declarations if m.start() > match.start()), len(masked))
        segment = masked[match.end():next_start]
        level, last_end = 0, None
        for offset, char in enumerate(segment):
            if char == '{':
                level += 1
            elif char == '}':
                level -= 1
                if level == 0:
                    last_end = match.end() + offset + 1
                elif level < 0:  # enclosing module's closing brace
                    break
        if last_end is None or level > 0:
            raise ValueError('unbounded Dafny declaration')
        start_line = source.count('\n', 0, match.start()) + 1
        end_line = source.count('\n', 0, last_end) + 1
        text = ''.join(lines[start_line - 1:end_line])
        if end_line - start_line + 1 > MAX_EXCERPT_LINES or len(text.encode()) > MAX_EXCERPT_BYTES:
            raise ValueError('oversized Dafny declaration excerpt')
        result.append({'ref': ref, 'kind': match.group(1), 'name': name,
                       'line_start': start_line, 'line_end': end_line,
                       'text': text, 'source_sha256': digest,
                       'text_sha256': hashlib.sha256(text.encode('utf-8')).hexdigest()})
    return result


def _changed_lines(original: str, mutated: str) -> list[dict]:
    before, after = original.splitlines(), mutated.splitlines()
    result = []
    for tag, a, b, c, d in difflib.SequenceMatcher(None, before, after, autojunk=False).get_opcodes():
        if tag == 'equal':
            continue
        for offset in range(max(b - a, d - c)):
            result.append({'line': a + offset + 1,
                           'original': before[a + offset] if a + offset < b else None,
                           'mutated': after[c + offset] if c + offset < d else None})
    if not result or len(result) > MAX_CHANGED_LINES:
        raise ValueError('empty or oversized negative-control diff')
    return result


def _span(masked: str, declarations: list, match) -> str:
    following = next((m.start() for m in declarations if m.start() > match.start()), len(masked))
    return masked[match.start():following]


def _statement(text: str) -> str:
    """The signature, requires and ensures of a lemma: the text before its proof body."""
    level, start = 0, None
    for offset, char in enumerate(text):
        if char == '{':
            if level == 0:
                start = offset  # the last top-level brace pair is the body
            level += 1
        elif char == '}':
            level -= 1
            if level < 0:
                break
    return text if start is None else text[:start]


def _enclosing(masked: str, declarations: list, source: str, number: int):
    """Return the declaration whose text holds a one-based line, or None."""
    offset = sum(len(line) for line in source.splitlines(keepends=True)[:number])
    containing = [match for match in declarations if match.start() < offset]
    return containing[-1] if containing else None


def _check_coverage(excerpts: list[dict], source_ref: str, changes: list[dict]) -> None:
    """Every changed line of a proof's source, apart from an include, must lie inside an excerpt."""
    spans = [(row['line_start'], row['line_end']) for row in excerpts if row['ref'].partition('#')[0] == source_ref]
    for row in changes:
        if row['original'] is not None and not row['original'].startswith('include ') and not any(
                start <= row['line'] <= end for start, end in spans):
            raise ValueError(f"changed line {row['line']} of {source_ref} lies outside every excerpt")


def _definition_refs(sources: dict[str, str], theorem_refs: list[str], changed: dict[str, set[int]]) -> list[str]:
    """Name the functions and predicates that the theorems' statements and the changed lines use.

    The search starts at the entry theorems' statements and the declarations
    that contain a changed line, and follows every named function or predicate.
    """
    masked = {ref: _mask(text) for ref, text in sources.items()}
    declarations = {ref: list(_DECL.finditer(text)) for ref, text in masked.items()}
    modules = {ref: re.search(r'(?m)^module\s+([A-Za-z_][A-Za-z_0-9]*)', text).group(1) for ref, text in masked.items()}
    by_module = {module: ref for ref, module in modules.items()}
    imports = {ref: {alias or module: by_module[module]
                     for alias, module in re.findall(r'(?m)^\s*import\s+(?:([A-Za-z_]\w*)\s*=\s*)?([A-Za-z_]\w*)', text)
                     if module in by_module}
               for ref, text in masked.items()}
    named = {}
    for ref, rows in declarations.items():
        for match in rows:
            if (ref, match.group(2)) in named:
                raise ValueError('ambiguous Dafny declaration')
            named[ref, match.group(2)] = match
    queue, seen = [], set()
    for theorem in theorem_refs:
        ref, _, name = theorem.partition('#')
        if (ref, name) not in named:
            raise ValueError('missing Dafny declaration')
        queue.append((ref, _statement(_span(masked[ref], declarations[ref], named[ref, name]))))
    for ref, numbers in changed.items():
        for number in sorted(numbers):
            holder = _enclosing(masked[ref], declarations[ref], sources[ref], number)
            if holder and holder.group(1) in ('function', 'predicate') and (ref, holder.group(2)) not in seen:
                seen.add((ref, holder.group(2)))
                queue.append((ref, _span(masked[ref], declarations[ref], holder)))
    while queue:
        ref, text = queue.pop()
        for alias, name in re.findall(r'(?<![\w.])(?:([A-Za-z_]\w*)\.)?([A-Za-z_]\w*)', text):
            target = imports[ref].get(alias) if alias else ref
            match = named.get((target, name))
            if match and match.group(1) in ('function', 'predicate') and (target, name) not in seen:
                seen.add((target, name))
                queue.append((target, _span(masked[target], declarations[target], match)))
    return [f'{ref}#{match.group(2)}' for ref, rows in declarations.items() for match in rows
            if (ref, match.group(2)) in seen]


def _difference(original_ref: str, original: str, copy_ref: str, mutated: str) -> str:
    """Describe every changed group of lines between a source and its altered copy."""
    before, after = original.splitlines(), mutated.splitlines()
    include = re.compile(r'include "([^"]+)"')
    sentences = []
    for tag, a, b, c, d in difflib.SequenceMatcher(None, before, after, autojunk=False).get_opcodes():
        if tag == 'equal':
            continue
        old, new = (' '.join(line.strip() for line in rows) for rows in (before[a:b], after[c:d]))
        paths = include.fullmatch(old), include.fullmatch(new)
        if all(paths) and (posixpath.normpath(posixpath.join(posixpath.dirname(original_ref), paths[0][1]))
                           == posixpath.normpath(posixpath.join(posixpath.dirname(copy_ref), paths[1][1]))):
            sentences.append(f'Line {a + 1} includes the same file by its path from the negative directory.')
        else:
            sentences.append(f'Replaces {old!r} with {new!r}.')
    return ' '.join(sorted(sentences, key=lambda sentence: not sentence.startswith('Replaces ')))


def build_core_enrichments(root: Path, sources: dict[str, str], theorem_refs: list[str],
                           controls: dict[str, str], extra_refs: tuple[str, ...] = ()) -> dict:
    """Return a workflow core's excerpts and its negative controls' changed lines.

    ``sources`` and ``controls`` map source references to recorded SHA-256
    digests. Each altered copy is compared with the source it differs least
    from; ``changed_from_ref`` names that source. The metadata records no
    mutation recipe, so the description is computed from the two files.
    """
    root = Path(root)
    texts = {ref: _bound_read(root, ref, digest) for ref, digest in sources.items()}
    negatives, changed = {}, {ref: set() for ref in texts}
    for ref, digest in controls.items():
        mutated = _bound_read(root, ref, digest)

        def distance(source_ref):
            return sum(max(b - a, d - c) for tag, a, b, c, d in difflib.SequenceMatcher(
                None, texts[source_ref].splitlines(), mutated.splitlines(), autojunk=False).get_opcodes() if tag != 'equal')

        original_ref = min(texts, key=distance)
        changes = _changed_lines(texts[original_ref], mutated)
        changed[original_ref].update(row['line'] for row in changes if row['original'] is not None)
        negatives[ref] = {'changed_from_ref': original_ref, 'changed_lines': changes,
                          'changed_lines_sha256': hashlib.sha256(json.dumps(changes, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()).hexdigest(),
                          'description': _difference(original_ref, texts[original_ref], ref, mutated),
                          'description_basis': 'source_difference'}
    refs = [*_definition_refs(texts, [*theorem_refs, *extra_refs], changed), *extra_refs, *theorem_refs]
    if len(refs) > MAX_EXCERPTS:
        raise ValueError('invalid declaration reference count')
    excerpts = []
    for ref, text in texts.items():
        selected = [item for item in refs if item.partition('#')[0] == ref]
        if selected:
            excerpts += _excerpts(text, ref, sources[ref], selected)
    excerpts.sort(key=lambda row: refs.index(row['ref']))
    for control in negatives.values():
        _check_coverage(excerpts, control['changed_from_ref'], control['changed_lines'])
    result = {'excerpts': excerpts, 'negative_control_details': negatives}
    if len(json.dumps(result, ensure_ascii=False).encode()) > MAX_ENRICHMENT_BYTES:
        raise ValueError('oversized proof enrichment')
    return result


def build_proof_enrichments(root: Path, metadata: dict) -> dict:
    """Return proof fields and per-source negative-control additions.

    Callers merge ``excerpts`` into the proof, ``retained_verification_details``
    into its retained verification, and ``negative_control_details[source_ref]``
    into each negative control. Limits apply independently of HTTP/page budgets.
    ``tasks_availability=unrecorded`` is deliberate: current retained metadata
    records only task counts, never task identities or their kinds.
    """
    slug = metadata['slug']
    if not isinstance(slug, str) or not _ID.fullmatch(slug):
        raise ValueError('invalid formal component slug')
    source_ref = f"formal/components/{slug}/{metadata['source']}"
    source = _bound_read(Path(root), source_ref, metadata['source_sha256'])
    contract = metadata['contract']
    refs = list(dict.fromkeys([*contract['specification_refs'], *contract['entry_theorem_refs']]))
    negatives = {}
    names = metadata['negative_sources']
    if not names or len(names) > 16 or len(names) != len(set(names)):
        raise ValueError('invalid negative-control source count')
    if set(names) != set(metadata['negative_sha256']) or set(names) != set(metadata['mutations']):
        raise ValueError('negative-control metadata coverage mismatch')
    for name in names:
        ref = f'formal/components/{slug}/{name}'
        mutated = _bound_read(Path(root), ref, metadata['negative_sha256'][name])
        mutation = metadata['mutations'][name]
        before, after = mutation['before'], mutation['after']
        occurrence = mutation['occurrence']
        if (not before or type(occurrence) is not int or occurrence < 0
                or source.count(before) != mutation['expected_occurrences']
                or occurrence >= source.count(before)):
            raise ValueError('invalid retained mutation recipe')
        start = 0
        for _ in range(occurrence + 1):
            start = source.index(before, start)
            end = start + len(before)
            if _ < occurrence:
                start = end
        if source[:start] + after + source[end:] != mutated:
            raise ValueError('negative-control source differs from retained mutation recipe')
        changes = _changed_lines(source, mutated)
        negatives[ref] = {'changed_lines': changes,
                          'changed_lines_sha256': hashlib.sha256(json.dumps(changes, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()).hexdigest(),
                          'description': f'Replaces {before.strip()!r} with {after.strip()!r}.',
                          'description_basis': 'retained_mutation_recipe'}
    # Add the declaration that holds a changed line, and the statements the proof pages quote.
    masked = _mask(source)
    declarations = list(_DECL.finditer(masked))
    numbers = sorted({row['line'] for item in negatives.values() for row in item['changed_lines'] if row['original'] is not None})
    holders = [_enclosing(masked, declarations, source, number) for number in numbers]
    names = [match.group(2) for match in holders if match] + list(QUOTED.get(slug, ()))
    excerpts = _excerpts(source, source_ref, metadata['source_sha256'],
                         list(dict.fromkeys([*refs, *(f'{source_ref}#{name}' for name in names)])))
    for item in negatives.values():
        _check_coverage(excerpts, source_ref, item['changed_lines'])
    result = {'excerpts': excerpts,
              'retained_verification_details': {
                  'tasks': [], 'tasks_availability': 'unrecorded',
                  'tasks_reason': 'Retained metadata records a verified task count, but no task names or kinds.'},
              'negative_control_details': negatives}
    if len(json.dumps(result, ensure_ascii=False).encode()) > MAX_ENRICHMENT_BYTES:
        raise ValueError('oversized proof enrichment')
    return result
