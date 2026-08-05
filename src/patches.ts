import { around } from "monkey-around";
import { type App, WorkspaceLeaf } from "obsidian";
import {
  findDailyLeaf,
  findLeafForFile,
  getTargetRoot,
  isDailyNoteFile,
  isEmptyLeaf,
  maybeDetachOrphan,
} from "./dailyNoteLeaf.js";
import type { DailyNoteTabSettings } from "./settings.js";

type OpenFile = WorkspaceLeaf["openFile"];

const LOG_PREFIX = "[obsidian-dairy-notes-pinned]";

/**
 * リダイレクト先が DeferredView のままだと setViewState は遅延状態を維持したまま
 * state だけ差し替えるため、後続の setPinned / setActiveLeaf を実ビュー前提の
 * 通常経路と同じ条件で走らせるべく先に読み込ませる。
 * isDeferred / loadIfDeferred は Obsidian 1.7.2 以降にのみ存在し、
 * 旧バージョンでは isDeferred が undefined になってこの分岐を通らない。
 */
async function loadIfDeferred(leaf: WorkspaceLeaf): Promise<void> {
  if (leaf.isDeferred) {
    await leaf.loadIfDeferred();
  }
}

/**
 * F1/F2 の中核パッチ。
 *
 * デイリーノートを開く全経路（コマンド・リボン・wikilink・Calendar系プラグイン・
 * クイックスイッチャー・ファイルエクスプローラー）は最終的に WorkspaceLeaf.openFile に
 * 合流するため、ここを唯一のフック点として使う（Workspace.getLeaf はどのファイルを
 * 開くか関知しないため、ファイル単位の判定には使えない）。
 *
 * リダイレクト先には必ずパッチ前の oldOpenFile を呼ぶ。パッチ済み openFile を
 * 呼ぶと自身の判定に再入し、無限ループや二重オープンを招くため。
 */
export function installDailyNoteTabPatch(
  app: App,
  getSettings: () => DailyNoteTabSettings,
): () => void {
  const uninstallOpenFilePatch = around(WorkspaceLeaf.prototype, {
    openFile(oldOpenFile: OpenFile): OpenFile {
      return async function (this: WorkspaceLeaf, file, openState) {
        try {
          const settings = getSettings();

          if (
            isDailyNoteFile(file) &&
            this.getRoot() === getTargetRoot(app, settings)
          ) {
            const existingDailyLeaf = findDailyLeaf(app, settings, this);
            const targetLeaf = existingDailyLeaf ?? this;

            await loadIfDeferred(targetLeaf);

            const result = await oldOpenFile.call(targetLeaf, file, openState);
            targetLeaf.setPinned(settings.f2Enabled);

            if (existingDailyLeaf) {
              app.workspace.setActiveLeaf(existingDailyLeaf, { focus: true });
              maybeDetachOrphan(this);
            }

            return result;
          }

          // F2 (ピン留め) の副作用対策: ピン留めされたデイリーノートタブから
          // 追い出される形で新規の空リーフが強制生成されたとき、そのファイルが
          // 既に別タブで開いていれば重複させずそちらを使い回す。
          // Quick Switcher 等、Obsidian 自身が既存リーフを直接再利用する経路は
          // isEmptyLeaf(this) が false になるため、ここでは何もせず素通りする
          // （Obsidian のネイティブな重複排除に任せる）。
          if (settings.f2Enabled && isEmptyLeaf(this)) {
            const dailyLeaf = findDailyLeaf(app, settings);
            const existingLeafForFile = dailyLeaf
              ? findLeafForFile(app, file, this.getRoot(), this, dailyLeaf)
              : null;

            if (existingLeafForFile) {
              await loadIfDeferred(existingLeafForFile);

              const result = await oldOpenFile.call(
                existingLeafForFile,
                file,
                openState,
              );
              app.workspace.setActiveLeaf(existingLeafForFile, {
                focus: true,
              });
              maybeDetachOrphan(this);
              return result;
            }
          }

          return oldOpenFile.call(this, file, openState);
        } catch (error) {
          console.error(
            `${LOG_PREFIX} openFile パッチでエラーが発生したため既定動作にフォールバックします`,
            error,
          );
          return oldOpenFile.call(this, file, openState);
        }
      };
    },
  });

  return () => {
    uninstallOpenFilePatch();
  };
}
