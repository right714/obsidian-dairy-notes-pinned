import {
  type App,
  FileView,
  type TFile,
  type WorkspaceItem,
  type WorkspaceLeaf,
} from "obsidian";
import {
  getAllDailyNotes,
  getDateFromFile,
  getDateUID,
} from "obsidian-daily-notes-interface";
import type { DailyNoteTabSettings } from "./settings.js";

/**
 * getDateFromFile はファイル名の日付書式マッチのみで判定するため、
 * 無関係なフォルダの同名ファイルを誤検知しないよう getAllDailyNotes と突き合わせる。
 */
export function isDailyNoteFile(file: TFile): boolean {
  const date = getDateFromFile(file, "day");
  if (!date) {
    return false;
  }

  const uid = getDateUID(date, "day");
  return getAllDailyNotes()[uid]?.path === file.path;
}

/**
 * Obsidian 1.7.2 以降、バックグラウンドのタブは DeferredView のまま復元され、
 * そのタブを一度も表示していない間は view が FileView にならない
 * （= instanceof / view.file ではファイルを特定できない）。
 * getViewState().state.file は遅延中でも復元対象のパスを保持しているため、
 * FileView でない場合はそちらを参照する。
 */
function getLeafFilePath(leaf: WorkspaceLeaf): string | null {
  if (leaf.view instanceof FileView) {
    return leaf.view.file?.path ?? null;
  }

  const file = leaf.getViewState().state?.file;
  return typeof file === "string" ? file : null;
}

function isDailyNotePath(app: App, path: string): boolean {
  const file = app.vault.getFileByPath(path);
  return file !== null && isDailyNoteFile(file);
}

export function getTargetRoot(
  app: App,
  settings: DailyNoteTabSettings,
): WorkspaceItem {
  switch (settings.placement) {
    case "left":
      return app.workspace.leftSplit;
    case "right":
      return app.workspace.rightSplit;
    case "main":
      return app.workspace.rootSplit;
  }
}

/**
 * リーフはユーザー操作でいつでも閉じられる/移動されるため、参照をキャッシュせず毎回ライブ走査する。
 */
export function findDailyLeaf(
  app: App,
  settings: DailyNoteTabSettings,
  exclude?: WorkspaceLeaf,
): WorkspaceLeaf | null {
  const targetRoot = getTargetRoot(app, settings);
  const leaves: WorkspaceLeaf[] = [];
  app.workspace.iterateAllLeaves((leaf) => {
    leaves.push(leaf);
  });

  const dailyLeaf = leaves.find((leaf) => {
    if (leaf === exclude || leaf.getRoot() !== targetRoot) {
      return false;
    }
    const path = getLeafFilePath(leaf);
    return path !== null && isDailyNotePath(app, path);
  });

  return dailyLeaf ?? null;
}

export function isEmptyLeaf(leaf: WorkspaceLeaf): boolean {
  return leaf.view.getViewType() === "empty";
}

/**
 * 指定ファイルを表示中のリーフを同一ルート内から探す。
 * ピン留めされたデイリーノートタブから離れて別ファイルを開くとき、
 * そのファイルが既に別タブで開いていれば使い回して重複タブを避けるためだけに使う
 * （ペイン間の優先順位付けや全ファイル横断の重複排除は意図的にスコープ外）。
 */
export function findLeafForFile(
  app: App,
  file: TFile,
  root: WorkspaceItem,
  ...exclude: WorkspaceLeaf[]
): WorkspaceLeaf | null {
  const leaves: WorkspaceLeaf[] = [];
  app.workspace.iterateAllLeaves((leaf) => {
    leaves.push(leaf);
  });

  const match = leaves.find((leaf) => {
    if (exclude.includes(leaf) || leaf.getRoot() !== root) {
      return false;
    }
    return getLeafFilePath(leaf) === file.path;
  });

  return match ?? null;
}

/**
 * リダイレクトの結果、空になったリーフだけを detach する。
 * detach() は「タブを閉じる」ボタンと同じ公開APIで、親タブグループの後始末は Obsidian 本体が行う。
 */
export function maybeDetachOrphan(leaf: WorkspaceLeaf): void {
  if (isEmptyLeaf(leaf)) {
    leaf.detach();
  }
}
