// Erweiterung für Obsidian: Holt beim Öffnen die Sicherung von Flinis und schreibt sie in den Ordner im Vault.
// Liest nur. An GitHub wird nichts geändert, im Vault nur die Notizen «Flinis <Jahr>».
const { Notice, Plugin, PluginSettingTab, Setting, normalizePath, requestUrl } = require('obsidian');

const MERKER = 'flinis-sicherung'; // liegt nur auf diesem Gerät, nicht im Vault. So wandert der Schlüssel nicht mit.
const WARTEN = 20000; // nicht öfter nachschauen
const GRUND = { 401: 'Der Zugangsschlüssel stimmt nicht oder ist abgelaufen.', 403: 'Der Zugangsschlüssel darf dieses Projekt nicht lesen.', 404: 'Projekt oder Sicherung nicht gefunden.' };

module.exports = class FlinisSicherung extends Plugin {
  async onload() {
    this.werte = { projekt: '', schluessel: '', ordner: 'Flinis', sha: {}, zeit: null, ...this.app.loadLocalStorage(MERKER) };
    this.addSettingTab(new Einstellungen(this.app, this));
    this.addCommand({ id: 'holen', name: 'Neusten Stand holen', callback: () => this.hole(true) });
    this.app.workspace.onLayoutReady(() => this.hole());
    this.registerDomEvent(document, 'visibilitychange', () => { if (!document.hidden) this.hole(); });
    this.registerDomEvent(window, 'focus', () => this.hole());
  }

  merke(neu) { Object.assign(this.werte, neu); this.app.saveLocalStorage(MERKER, this.werte); }

  async frage(pfad, art = 'application/vnd.github+json') {
    // Der Zusatz am Schluss verhindert, dass ein alter Stand aus dem Zwischenspeicher kommt
    const a = await requestUrl({ url: `https://api.github.com/repos/${this.werte.projekt}/contents/${pfad}?t=${Date.now()}`, headers: { Accept: art, Authorization: `Bearer ${this.werte.schluessel}` }, throw: false });
    if (a.status >= 400) throw new Error(GRUND[a.status] ?? `GitHub antwortet nicht richtig (${a.status}).`);
    return a;
  }

  async hole(laut = false) {
    if (!this.werte.projekt || !this.werte.schluessel) { if (laut) new Notice('Flinis: Trage zuerst Projekt und Zugangsschlüssel ein.'); return; }
    if (this.laeuft || (!laut && Date.now() - (this.zuletzt ?? 0) < WARTEN)) return;
    this.laeuft = true;
    this.zuletzt = Date.now();
    try {
      const { vault } = this.app;
      const ordner = normalizePath(this.werte.ordner || 'Flinis');
      const dateien = (await this.frage('Flinis')).json.filter((d) => /^Flinis \d{4}\.md$/.test(d.name));
      let neu = 0;
      for (const d of dateien) {
        const ziel = `${ordner}/${d.name}`;
        const da = vault.getFileByPath(ziel);
        if (da && this.werte.sha[d.name] === d.sha) continue;
        const text = (await this.frage(`Flinis/${encodeURIComponent(d.name)}`, 'application/vnd.github.raw+json')).text;
        // Nur übernehmen, was wirklich von Flinis stammt und ganz angekommen ist
        if (!text.includes('#/uebernehmen/') || !text.trimEnd().endsWith('```')) throw new Error('Die Sicherung ist unvollständig. Es wurde nichts geändert.');
        if (!vault.getFolderByPath(ordner)) await vault.createFolder(ordner);
        if (da) await vault.process(da, () => text); else await vault.create(ziel, text);
        this.merke({ sha: { ...this.werte.sha, [d.name]: d.sha } });
        neu += 1;
      }
      this.merke({ zeit: new Date().toISOString() });
      if (laut) new Notice(neu ? 'Flinis: Neuster Stand ist da.' : 'Flinis: Alles ist schon aktuell.');
    } catch (f) {
      console.error(f);
      // Ohne Internet still bleiben, ausser man hat selbst gedrückt
      if (laut || Object.values(GRUND).includes(f.message)) new Notice(`Flinis: ${Object.values(GRUND).includes(f.message) || /unvollständig|GitHub/.test(f.message) ? f.message : 'Keine Verbindung. Hast du Internet?'}`);
    } finally { this.laeuft = false; }
  }
};

class Einstellungen extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }

  display() {
    const { containerEl: e, plugin: p } = this;
    e.empty();
    e.createEl('p', { text: 'Gib die gleichen Angaben ein wie in Flinis unter «Automatische Sicherung».' });
    const feld = (name, text, schluessel, platz, geheim) => new Setting(e).setName(name).setDesc(text).addText((t) => {
      if (geheim) t.inputEl.type = 'password';
      t.setPlaceholder(platz).setValue(p.werte[schluessel]).onChange((w) => p.merke({ [schluessel]: w.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''), sha: {} }));
    });
    feld('Privates GitHub-Projekt', 'So geschrieben: name/projekt', 'projekt', 'name/projekt');
    feld('Zugangsschlüssel', 'Bleibt auf diesem Gerät und kommt nicht in den Vault.', 'schluessel', 'github_pat_…', true);
    feld('Ordner im Vault', 'Hierhin kommt die Notiz.', 'ordner', 'Flinis');
    new Setting(e).setName('Neusten Stand holen').setDesc(p.werte.zeit ? `Zuletzt nachgeschaut: ${new Date(p.werte.zeit).toLocaleString('de-CH')}` : 'Passiert sonst von selbst beim Öffnen von Obsidian.')
      .addButton((b) => b.setButtonText('Jetzt holen').setCta().onClick(async () => { await p.hole(true); this.display(); }));
  }
}
