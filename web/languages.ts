import be from "./languages/be.json";
import bg from "./languages/bg.json";
import bs from "./languages/bs.json";
import ca from "./languages/ca.json";
import cs from "./languages/cs.json";
import cy from "./languages/cy.json";
import da from "./languages/da.json";
import de from "./languages/de.json";
import el from "./languages/el.json";
import en from "./languages/en.json";
import es from "./languages/es.json";
import et from "./languages/et.json";
import eu from "./languages/eu.json";
import fi from "./languages/fi.json";
import fr from "./languages/fr.json";
import ga from "./languages/ga.json";
import gl from "./languages/gl.json";
import hr from "./languages/hr.json";
import hu from "./languages/hu.json";
import is from "./languages/is.json";
import it from "./languages/it.json";
import ko from "./languages/ko.json";
import lb from "./languages/lb.json";
import lt from "./languages/lt.json";
import lv from "./languages/lv.json";
import mk from "./languages/mk.json";
import mt from "./languages/mt.json";
import nl from "./languages/nl.json";
import no from "./languages/no.json";
import pl from "./languages/pl.json";
import pt from "./languages/pt.json";
import ro from "./languages/ro.json";
import ru from "./languages/ru.json";
import sk from "./languages/sk.json";
import sl from "./languages/sl.json";
import sq from "./languages/sq.json";
import sr from "./languages/sr.json";
import sv from "./languages/sv.json";
import tr from "./languages/tr.json";
import uk from "./languages/uk.json";

export type Home = Omit<typeof en, "recaps1" | "mistakes1"> & { recaps1?: string; mistakes1?: string };
export type Stat = keyof typeof en["stats"];

export const LANGUAGES: Record<string, Home> = {
  be, bg, bs, ca, cs, cy, da, de, el, en, es, et, eu, fi, fr, ga, gl, hr, hu, is, it, ko, lb, lt, lv, mk, mt, nl, no, pl, pt, ro, ru, sk, sl, sq, sr, sv, tr, uk,
};
const SAME: Record<string, string> = { nb: "no", nn: "no", sh: "sr" };
export const NAMES = Object.entries(LANGUAGES).map(([code, { language }]) => [code, language] as const).sort(([, a], [, b]) => a.localeCompare(b, "en"));

function known(tag: string): string {
  const code = tag.trim().toLowerCase().split("-")[0]!;
  const as = SAME[code] ?? code;
  return Object.hasOwn(LANGUAGES, as) ? as : "";
}

export function choose(asked: string, kept: string, accepted: string): string {
  const wished = accepted.slice(0, 500).split(",").map((part) => {
    const [tag, ...more] = part.split(";");
    const q = Number(more.find((m) => m.trim().startsWith("q="))?.trim().slice(2) ?? 1);
    return [known(tag!), Number.isFinite(q) ? q : 0] as const;
  });
  return known(asked) || known(kept) || wished.filter(([code, q]) => code && q > 0).sort((a, b) => b[1] - a[1])[0]?.[0] || "en";
}

const ROUND = /^[\u0020-\u00ff\u0131\u0152\u0153\u0174-\u0178\u2010-\u203a\uac00-\ud7af]*$/;
export const round = ({ stats: _, public: __, agree: ___, ...loud }: Home): boolean => ROUND.test(Object.values(loud).join(""));
