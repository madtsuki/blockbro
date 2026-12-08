class_name CharacterDef
extends Resource
## A playable character: a skin with the same hitbox as every other (GDD §4). Saved as
## `data/characters/<id>.tres`; Characters lists them. Until our art lands (D3) a character is a
## code-drawn placeholder in its colours.

@export var id := ""
@export var display_name := ""
## The body's colour in the placeholder drawing.
@export var colour := Color.WHITE
## The cap, hair or hat, drawn as a band across the top.
@export var trim := Color.WHITE
