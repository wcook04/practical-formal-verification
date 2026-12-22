from __future__ import annotations

import codecs
import json

import pytest

from microcosm_core import schemas


@pytest.mark.parametrize("container", [bytes, bytearray])
@pytest.mark.parametrize(
    ("encoding", "bom"),
    [
        ("utf-8", b""),
        ("utf-8", codecs.BOM_UTF8),
        ("utf-16-be", b""),
        ("utf-16-be", codecs.BOM_UTF16_BE),
        ("utf-16-le", b""),
        ("utf-16-le", codecs.BOM_UTF16_LE),
        ("utf-32-be", b""),
        ("utf-32-be", codecs.BOM_UTF32_BE),
        ("utf-32-le", b""),
        ("utf-32-le", codecs.BOM_UTF32_LE),
    ],
)
def test_binary_json_decodes_like_stdlib(container, encoding, bom):
    for source in ('{"é": [1, null, true]}', "1", '"\ud800"'):
        encoded = container(bom + source.encode(encoding, "surrogatepass"))
        assert schemas.loads_json_strict(encoded) == json.loads(encoded)


@pytest.mark.parametrize(
    "malformed",
    [b"", b"00", b"\x00a\x00", b"\xff", b"\xff\xfe\x00", codecs.BOM_UTF8 * 2 + b"{}"],
)
def test_binary_json_preserves_error_type_and_location(malformed):
    try:
        json.loads(malformed)
    except json.JSONDecodeError as error:
        expected = f"fixture: invalid JSON: {error}"
        with pytest.raises(schemas.StrictJsonError) as actual:
            schemas.loads_json_strict(malformed, "fixture")
        assert str(actual.value) == expected
        assert actual.value.__cause__.pos == error.pos
    except UnicodeError as error:
        with pytest.raises(type(error)) as actual:
            schemas.loads_json_strict(malformed, "fixture")
        assert actual.value.args == error.args
    else:
        pytest.fail("the stdlib accepted the malformed fixture")


def test_text_bom_keeps_its_distinct_error():
    with pytest.raises(schemas.StrictJsonError, match="Unexpected UTF-8 BOM"):
        schemas.loads_json_strict("\ufeff{}")


def test_bytes_subclass_keeps_the_stdlib_decode_hook():
    class CustomBytes(bytes):
        def decode(self, encoding, errors):
            assert encoding == "utf-8"
            assert errors == "surrogatepass"
            return '{"decoded": true}'

    assert schemas.loads_json_strict(CustomBytes(b"{}")) == {"decoded": True}


@pytest.mark.parametrize("encoding", ["utf-8", "utf-16", "utf-32-be"])
def test_binary_json_duplicate_keys_compare_decoded_escaped_names(encoding):
    document = r'{"nested":{"😀":1,"\ud83d\ude00":2}}'
    with pytest.raises(schemas.DuplicateJsonKeyError) as error:
        schemas.loads_json_strict(document.encode(encoding), "fixture")
    assert str(error.value) == "fixture: duplicate JSON key '😀'"

    separate = r'[{"a":1},{"\u0061":2},{"é":3,"e\u0301":4}]'
    assert schemas.loads_json_strict(separate.encode(encoding)) == json.loads(separate)


def test_jsonl_skips_unicode_whitespace_and_preserves_physical_lines(tmp_path):
    source = tmp_path / "rows.jsonl"
    blank = "\x1c\x1f\x85\xa0\u1680\u2000\u200a\u2028\u2029\u202f\u205f\u3000"
    rows = '{"a":1}\r\n' + blank + '\r\n{"a":2}\n'
    source.write_bytes(rows.encode("utf-8"))
    assert schemas.read_jsonl_strict(source) == [{"a": 1}, {"a": 2}]

    source.write_bytes((rows + "[]\n").encode("utf-8"))
    with pytest.raises(schemas.StrictJsonObjectError, match="rows.jsonl:4 is not a JSON object"):
        schemas.read_jsonl_strict(source)

    source.write_bytes((rows + "\u200b\n").encode("utf-8"))
    with pytest.raises(schemas.StrictJsonError, match="rows.jsonl:4: invalid JSON"):
        schemas.read_jsonl_strict(source)


def test_prefix_decision_controls_the_codec(monkeypatch):
    def choose_utf8(name, *facts):
        assert name == "json_prefix_encoding"
        return 0

    monkeypatch.setattr(schemas, "decide", choose_utf8)
    with pytest.raises(schemas.StrictJsonError, match="invalid JSON"):
        schemas.loads_json_strict("{}".encode("utf-16-le"))


def test_blank_codepoint_decision_controls_row_admission(monkeypatch, tmp_path):
    path = tmp_path / "rows.jsonl"
    path.write_text('{"id":1}\n', encoding="utf-8")

    def mark_all_blank(name, codepoint):
        assert name == "jsonl_blank_codepoint"
        return True

    monkeypatch.setattr(schemas, "decide", mark_all_blank)
    assert schemas.read_jsonl_strict(path) == []
