// Leitet aus Plan und Buchungen alles ab: Monate, Schulden, Steuern, Konten und Jahr.
// Der Plan steckt in den Daten. Hier stehen nur die Regeln, nach denen ein Posten seinen Betrag bekommt.
import { rund, MONATE } from './format.js';

// Ein Monat beginnt am Lohntag. 0 ist die Zeit vor dem ersten Lohn des Jahres.
export function periodeVon(tag, { jahr, lohntag }) {
  const [j, m, t] = tag.split('-').map(Number);
  return Math.min(12, Math.max(0, (j - jahr) * 12 + m - (t >= lohntag ? 0 : 1)));
}
export function endeVon(nr, { jahr, lohntag }) {
  return new Date(Date.UTC(jahr, nr, lohntag - 1));
}
// Tage bis und mit dem letzten Tag vor dem Lohn
export function tageBis(tag, nr, plan) {
  return Math.max(0, Math.round((endeVon(nr, plan) - Date.parse(`${tag}T00:00:00Z`)) / 864e5) + 1);
}

const summe = (liste) => rund(liste.reduce((a, b) => a + b, 0));

function planwert(regel, nr, k) {
  const { wert, posten, topf, steuer, schuldOffen, steuerOffen, ein } = k;
  switch (regel.art) {
    case 'fix': return wert(regel.annahme);
    case 'monate': {
      const e = regel.monate[nr];
      if (!e) return 0;
      const [a, b] = e.teil ?? [1, 1];
      return rund((wert(e.annahme) * a) / b);
    }
    case 'rate': return Math.min(wert(regel.annahme), schuldOffen(regel.schuld));
    // Jede Karte bekommt ihre Rate und das, was die Karten davor nicht mehr brauchen
    case 'stufe': {
      if (!k.begonnen(regel.schuld)) return 0;
      const t = (topf[regel.topf] ??= { raten: 0, bezahlt: 0 });
      t.raten += wert(regel.annahme);
      const da = t.raten - t.bezahlt + (regel.extra ? posten[regel.extra]?.plan ?? 0 : 0);
      const zahlt = Math.max(0, rund(Math.min(da, schuldOffen(regel.schuld))));
      t.bezahlt += zahlt;
      return zahlt;
    }
    case 'steuer': {
      const da = wert(regel.budget) - (steuer[regel.budget] ?? 0);
      const zahlt = rund(regel.schuld ? Math.min(da, steuerOffen(regel.schuld)) : da);
      steuer[regel.budget] = (steuer[regel.budget] ?? 0) + zahlt;
      return zahlt;
    }
    case 'ueberschuss': return rund(ein() - summe((regel.monate?.[nr] ?? regel.standard).map(wert)));
    case 'reserve': {
      const t = topf[regel.topf] ?? { raten: 0, bezahlt: 0 };
      return rund((posten[regel.extra]?.plan ?? 0) - Math.max(0, t.bezahlt - t.raten));
    }
    default: return 0;
  }
}

export function rechne({ plan, buchungen }) {
  const werte = new Map(plan.annahmen.map((a) => [a.id, a.wert]));
  const wert = (id) => werte.get(id) ?? 0;
  const ist = new Map();
  for (const b of buchungen) {
    const k = `${b.monat}/${b.posten}`;
    ist.set(k, rund((ist.get(k) ?? 0) + b.betrag));
  }
  const istVon = (nr, id) => ist.get(`${nr}/${id}`) ?? null;

  const ueber = plan.uebergang.posten.map((p) => ({ ...p, ist: istVon(0, p.id), notiz: p.notiz ?? '' }));
  const uebergang = {
    nr: 0, name: plan.uebergang.titel, hinweis: plan.uebergang.hinweis, liste: ueber,
    plan: summe(ueber.map((p) => p.plan)), ist: summe(ueber.map((p) => p.ist ?? 0)),
  };

  // Ein später dazugekommener Kredit oder ein Konto beginnt erst im Monat «ab»
  const anfangs = (x) => (x.ab > 1 || !x.start ? 0 : rund(wert(x.start)));
  let offen = new Map(plan.schulden.map((s) => [s.id, anfangs(s)]));
  let steuern = new Map(plan.steuern.map((s) => [s.id, anfangs(s)]));
  let stand = new Map(plan.konten.map((k) => [k.id, anfangs(k)]));

  const monate = MONATE.map((name, i) => {
    const nr = i + 1;
    const notizen = plan.notizen?.[nr] ?? {};
    for (const s of plan.schulden) if (s.ab === nr && nr > 1) offen.set(s.id, rund(wert(s.start)));
    for (const x of plan.konten) if (x.ab === nr && nr > 1) stand.set(x.id, rund(x.start ? wert(x.start) : 0));
    const zins = new Map(plan.schulden.map((s) => [s.id, rund((offen.get(s.id) * wert(s.zins)) / 12)]));
    const posten = {};
    const einIds = plan.gruppen.filter((g) => g.art === 'ein').flatMap((g) => g.posten.map((p) => p.id));
    const k = {
      wert, posten, topf: {}, steuer: {},
      begonnen: (id) => nr >= (plan.schulden.find((s) => s.id === id)?.ab ?? 1),
      schuldOffen: (id) => rund(offen.get(id) + zins.get(id)),
      steuerOffen: (id) => steuern.get(id),
      ein: () => summe(einIds.map((id) => posten[id].plan)),
    };
    const gruppen = plan.gruppen.map((g) => {
      const alle = g.posten.map((p) => {
        const e = { id: p.id, name: p.name, frei: Boolean(p.frei), plan: planwert(p.regel, nr, k), ist: istVon(nr, p.id), weg: Boolean(p.weg), notiz: notizen.posten?.[p.id] ?? '' };
        e.gilt = e.ist ?? e.plan;
        posten[p.id] = e;
        return e;
      });
      const liste = alle.filter((p) => !p.weg || p.ist !== null);
      const mitIst = liste.filter((p) => p.ist !== null);
      return { id: g.id, name: g.name, ein: g.art === 'ein', liste, plan: summe(liste.map((p) => p.plan)), ist: mitIst.length ? summe(mitIst.map((p) => p.ist)) : null };
    });
    const seite = (ein, feld) => summe(gruppen.filter((g) => g.ein === ein).map((g) => g[feld] ?? 0));
    const einnahmen = { plan: seite(true, 'plan'), ist: gruppen.some((g) => g.ein && g.ist !== null) ? seite(true, 'ist') : null };
    const ausgaben = { plan: seite(false, 'plan'), ist: gruppen.some((g) => !g.ein && g.ist !== null) ? seite(false, 'ist') : null };
    // Bei freien Posten wie Essen ist eine Buchung nur ein Teil. Darum zählt mindestens der Plan.
    const voraus = summe(gruppen.flatMap((g) => g.liste.map((p) => (g.ein ? p.gilt : -(p.frei ? Math.max(p.plan, p.ist ?? 0) : p.gilt)))));
    const rest = { plan: rund(einnahmen.plan - ausgaben.plan), ist: einnahmen.ist === null ? null : rund(einnahmen.ist - (ausgaben.ist ?? 0)), voraus, notiz: notizen.rest ?? '' };

    const schulden = plan.schulden.map((s) => {
      const anfang = offen.get(s.id);
      const { gilt, ist: bezahlt } = posten[s.posten];
      const ende = rund(anfang + zins.get(s.id) - gilt);
      return { id: s.id, name: s.name, karte: Boolean(s.karte), start: rund(wert(s.start)), anfang, zins: zins.get(s.id), bezahlt: gilt, ende, jetzt: bezahlt === null ? anfang : ende };
    });
    const steuer = plan.steuern.map((s) => {
      const anfang = steuern.get(s.id);
      const { gilt, ist: bezahlt } = posten[s.posten];
      const ende = rund(anfang - gilt);
      return { id: s.id, name: s.name, anfang, bezahlt: gilt, ende, jetzt: bezahlt === null ? anfang : ende };
    });
    const konten = plan.konten.map((x) => {
      const anfang = stand.get(x.id);
      const zaehlt = !x.ein.monate || x.ein.monate.includes(nr);
      const ein = zaehlt ? posten[x.ein.posten].gilt : 0;
      const aus = x.leeren?.includes(nr) ? anfang : summe((x.aus?.[nr] ?? []).map(wert));
      return { id: x.id, name: x.name, anfang, ein, aus, ende: rund(anfang + ein - aus), jetzt: rund(anfang + (zaehlt ? posten[x.ein.posten].ist ?? 0 : 0)) };
    });
    offen = new Map(schulden.map((s) => [s.id, s.ende]));
    steuern = new Map(steuer.map((s) => [s.id, s.ende]));
    stand = new Map(konten.map((s) => [s.id, s.ende]));
    const total = (liste, feld) => summe(liste.map((x) => x[feld]));
    return {
      nr, name, gruppen, posten, einnahmen, ausgaben, rest, schulden, steuern: steuer, konten,
      schuld: { anfang: total(schulden, 'anfang'), zins: total(schulden, 'zins'), ende: total(schulden, 'ende'), jetzt: total(schulden, 'jetzt') },
      steuerOffen: { anfang: total(steuer, 'anfang'), ende: total(steuer, 'ende'), jetzt: total(steuer, 'jetzt') },
      kartenEnde: total(schulden.filter((s) => s.karte), 'ende'),
    };
  });

  const ueberJahr = (f) => {
    const ists = monate.map((m) => f(m).ist).filter((x) => x !== null);
    return { plan: summe(monate.map((m) => f(m).plan)), ist: ists.length ? summe(ists) : null };
  };
  const jahr = {
    einnahmen: ueberJahr((m) => m.einnahmen), ausgaben: ueberJahr((m) => m.ausgaben), rest: ueberJahr((m) => m.rest),
    gruppen: plan.gruppen.map((g, i) => ({ name: g.name, ...ueberJahr((m) => m.gruppen[i]), liste: g.posten.map((p) => ({ name: p.name, weg: p.weg, ...ueberJahr((m) => m.posten[p.id]) })).filter((p) => !p.weg || p.ist !== null) })),
  };
  return { uebergang, monate, jahr, schuldStart: summe(plan.schulden.map((s) => wert(s.start))) };
}
