import { Notice, Plugin, moment as rawMoment } from "obsidian";
import { getAllDailyNotes, getDailyNote } from "obsidian-daily-notes-interface";
import { installDailyNoteTabPatch } from "./patches.js";
import {
  type DailyNoteTabSettings,
  DailyNoteTabSettingTab,
  DEFAULT_SETTINGS,
} from "./settings.js";

/**
 * obsidian.d.ts は `import * as Moment from 'moment'` 経由で moment を再エクスポートしているが、
 * このプロジェクトの nodenext(ESM) + verbatimModuleSyntax の組み合わせでは
 * namespace import の呼び出しシグネチャが失われて型上 non-callable になる（TypeScript 7 時点の挙動）。
 * 実体は Obsidian が注入する window.moment そのままなので、境界でのみ型を補正する。
 */
const moment = rawMoment as unknown as () => import("moment").Moment;

export default class DailyNoteTabPlugin extends Plugin {
  settings: DailyNoteTabSettings = DEFAULT_SETTINGS;
  private uninstallPatch: (() => void) | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.uninstallPatch = installDailyNoteTabPatch(this.app, () => {
      return this.settings;
    });
    this.addSettingTab(new DailyNoteTabSettingTab(this.app, this));

    this.addCommand({
      id: "open-todays-daily-note",
      name: "今日のデイリーノートを開く",
      callback: () => {
        return this.openTodayNote();
      },
    });
    this.addRibbonIcon("calendar", "今日のデイリーノートを開く", () => {
      return this.openTodayNote();
    });
  }

  onunload(): void {
    this.uninstallPatch?.();
    this.uninstallPatch = null;
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private async openTodayNote(): Promise<void> {
    const date = moment();
    const file = getDailyNote(date, getAllDailyNotes());

    if (!file) {
      new Notice(
        "今日のデイリーノートが見つかりません。先に作成してください。",
      );
      return;
    }

    await this.app.workspace.getLeaf("tab").openFile(file);
  }
}
