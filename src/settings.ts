import { type App, PluginSettingTab, Setting } from "obsidian";
import type DailyNoteTabPlugin from "./main.js";

export type TabPlacement = "main" | "left" | "right";

export type DailyNoteTabSettings = {
  placement: TabPlacement;
  f2Enabled: boolean;
};

export const DEFAULT_SETTINGS: DailyNoteTabSettings = {
  placement: "main",
  f2Enabled: true,
};

export class DailyNoteTabSettingTab extends PluginSettingTab {
  private readonly plugin: DailyNoteTabPlugin;

  constructor(app: App, plugin: DailyNoteTabPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("デイリーノートタブの配置")
      .setDesc("専用タブを探す/作成するワークスペース領域")
      .addDropdown((dropdown) => {
        return dropdown
          .addOption("main", "メインエリア")
          .addOption("left", "左サイドバー")
          .addOption("right", "右サイドバー")
          .setValue(this.plugin.settings.placement)
          .onChange(async (value) => {
            this.plugin.settings.placement = value as TabPlacement;
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("他ノートは常に新規タブで開く")
      .setDesc(
        "デイリーノートタブがアクティブなとき、別のノートを開く操作は新規タブになります（ピン留め相当の挙動）",
      )
      .addToggle((toggle) => {
        return toggle
          .setValue(this.plugin.settings.f2Enabled)
          .onChange(async (value) => {
            this.plugin.settings.f2Enabled = value;
            await this.plugin.saveSettings();
          });
      });
  }
}
