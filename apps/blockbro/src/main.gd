extends Control
## Entry scene. A placeholder until the game flow lands (docs/MIGRATION.md, phase 5).

@onready var _version_label: Label = %VersionLabel


func _ready() -> void:
	_version_label.text = "BlockBro %s" % ProjectSettings.get_setting("application/config/version")
