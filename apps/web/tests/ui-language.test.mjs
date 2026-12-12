import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeUiLanguage, translateUiText } from "../src/lib/ui-language.ts";

test("only supported interface-language values are accepted", () => {
  assert.equal(normalizeUiLanguage("en-US"), "en-US");
  assert.equal(normalizeUiLanguage("pt-BR"), "pt-BR");
  assert.equal(normalizeUiLanguage("fr-FR"), "pt-BR");
  assert.equal(normalizeUiLanguage(null), "pt-BR");
});

test("Portuguese stays the source language and English uses the selected dictionary", () => {
  const dictionary = { "Salvar {name}": "Save {name}" };
  assert.equal(translateUiText("pt-BR", "Salvar {name}", dictionary, { name: "profile" }), "Salvar profile");
  assert.equal(translateUiText("en-US", "Salvar {name}", dictionary, { name: "profile" }), "Save profile");
  assert.equal(translateUiText("en-US", "Início", dictionary), "Início");
});
