/**
 * The Unity scripts and prefabs the converter understands, by GUID (from their `.meta` files in
 * BlockBro-old). Entities are found by the script on them, so a prefab copy that was unpacked in a
 * scene still converts; the prefab GUIDs mark which objects are accounted for.
 */
export const SCRIPT = {
  mainPlayer: { guid: "a16fb7324600a204a839e09bfe6960cb", path: "Assets/Scripts/MainPlayer/MainPlayer.cs" },
  block: { guid: "e3ff67cf1a7fc76469879802652ce1aa", path: "Assets/Scripts/Block.cs" },
  key: { guid: "fb9c1bb8b70b73c4fad0e7867f8479b8", path: "Assets/Scripts/Key.cs" },
  door: { guid: "29c9c6d01c71048d7831d7b1d1cdd86b", path: "Assets/Scripts/Door.cs" },
  keyDoor: { guid: "2f1a3491c69483b4d9cfba2c952f886c", path: "Assets/Scripts/KeyDoor.cs" },
  button: {
    guid: "cc2849c9240205a408176c1d3be062a8",
    path: "Assets/Scripts/Interactables/BlockBroButton.cs",
  },
  gate: { guid: "880e0f86ac1ffc74fbb93768e5151588", path: "Assets/Scripts/Interactables/Gate/Gate.cs" },
  portal: { guid: "7629d2dcd34df234bab14c998848557d", path: "Assets/Scripts/Portal.cs" },
  lolli: { guid: "4db2a5a306845ae4f9ecfa011dbf1b9b", path: "Assets/Scripts/PowerUps/Speed/Lolli.cs" },
  speed: { guid: "e4e19ffd86db8ed489786aa941ccf79f", path: "Assets/Scripts/PowerUps/Speed/Speed.cs" },
} as const;

export const PREFAB = {
  mainPlayer: { guid: "3ef89569778c7ba42b9d3cf91f68d99d", path: "Assets/Prefabs/MainPlayerPrefab.prefab" },
  block: { guid: "9798c2e5d25eaae4ab40c2eb0e0018fd", path: "Assets/Prefabs/Block.prefab" },
  keysDoors: { guid: "c0a7d81cbc81b8844900ab576d5c8c49", path: "Assets/Prefabs/KeysDoors.prefab" },
  key: { guid: "8e9f76667b42ded40bc7410bf98fd427", path: "Assets/Prefabs/Key.prefab" },
  door: { guid: "a7fb51c2c05f941d991d2193f0ae06cd", path: "Assets/Prefabs/Door.prefab" },
  button: {
    guid: "91f5945b3e454b141a0efd6fd70a70f4",
    path: "Assets/Prefabs/Interactables/BlockBroButton.prefab",
  },
  gate: { guid: "0bb08e3e3afdb744e9f8eacfe2412a10", path: "Assets/Prefabs/Interactables/Gate/Gate.prefab" },
  portalsRedBlue: { guid: "24006dc84df99cc4aafceec7db37f442", path: "Assets/Prefabs/PortalsRedBlue.prefab" },
  portalsGreenPink: {
    guid: "0c8dc73e01792ea42b3a4dce4e45b179",
    path: "Assets/Prefabs/PortalsGreenPink.prefab",
  },
  speedPowerUp: { guid: "0b393db59bd7f1a4cbb9aa6c6824e298", path: "Assets/Prefabs/PowerUps/Speed/SpeedPU.prefab" },
  boost: { guid: "171ea6413615bd94599815bd7ee25c78", path: "Assets/Prefabs/Boost.prefab" },
  mainBackground: { guid: "85471aff9f6b43643b460b8495593e6d", path: "Assets/Backgrounds/MainBG.prefab" },
  mountainsBackground: { guid: "4552460ba556f2242808d1dd75f0860f", path: "Assets/Prefabs/Mountains_BG.prefab" },
  gameManager: { guid: "b93c640a91c7e2242b8bdda0efd87abe", path: "Assets/Prefabs/GameManager.prefab" },
} as const;

/** Prefabs whose objects are fully accounted for (entities, the player rig, managers, backdrops). */
export const KNOWN_PREFAB_GUIDS: ReadonlySet<string> = new Set(
  Object.values(PREFAB).map((prefab) => prefab.guid),
);

export const KNOWN_SCRIPT_GUIDS: ReadonlySet<string> = new Set(
  Object.values(SCRIPT).map((script) => script.guid),
);
