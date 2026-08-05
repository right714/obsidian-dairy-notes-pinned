# obsidian-dairy-notes-pinned

DairyNotesをピン留めし、常に同じタブで異なるDairyNotesを開けるようにするプラグイン。<br />
DairyNotesを見ている際に別のノートを開く際はデフォルトのピン留め動作と同様に、別タブでノートを開くようにする。<br />
もし開こうとしているノートがすでに開かれていたらそのタブに移動する（重複して開かないようにする）。

## Get started

```bash
npm run build
```

### Plugin install

```bash
mkdir -p "<Vaultパス>/.obsidian/plugins/obsidian-dairy-notes-pinned"
ln -s "<リポジトリパス>/manifest.json" "<Vaultパス>/.obsidian/plugins/obsidian-dairy-notes-pinned/manifest.json"
ln -s "<リポジトリパス>/main.js" "<Vaultパス>/.obsidian/plugins/obsidian-dairy-notes-pinned/main.js"
```
