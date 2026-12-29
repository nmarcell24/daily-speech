/** Raise this whenever criteria, weights or level texts change: older scores stop being comparable. */
export const RUBRIC_VERSION = 1;

/** Only criteria with at least this score count as strengths, so weak work is never praised. */
export const STRENGTH_MIN_SCORE = 7;

type Criterion = {
  label: string;
  /** What scores 1–2, 3–4, 5–6, 7–8 and 9–10 look like. */
  levels: readonly [string, string, string, string, string];
};

export const CRITERIA = {
  clarity: {
    label: "Világosság",
    levels: [
      "A hallgató nem érti, miről van szó.",
      "A fő gondolat csak találgatással rakható össze, sok a homályos vagy félbehagyott mondat.",
      "A fő gondolat érthető, de több mondatot magában kell pontosítania a hallgatónak.",
      "Elsőre érthető, konkrét szavakat és példákat használ, legfeljebb egy-két homályos ponttal.",
      "Minden mondat elsőre érthető, a lényeg egy mondatban visszamondható.",
    ],
  },
  structure: {
    label: "Logikus felépítés",
    levels: [
      "Összefüggéstelen gondolatok követik egymást.",
      "Ugrál a gondolatok között, a kapcsolatuk többnyire nem derül ki.",
      "Van felismerhető vonal, de akad kitérő, ismétlés vagy hiányzó átkötés.",
      "Jól követhető sorrend, a gondolatok többsége egymásra épül.",
      "Tudatos szerkezet: minden rész a helyén van, és az átkötések vezetik a hallgatót.",
    ],
  },
  openingClosing: {
    label: "Nyitás és zárás",
    levels: [
      "Nincs sem nyitás, sem zárás, a beszéd csak elkezdődik és abbamarad.",
      "Az egyik hiányzik, a másik esetleges, például „hát, ennyi”.",
      "Van nyitás és zárás is, de semmitmondó vagy bizonytalan.",
      "A nyitás kijelöli a témát, a zárás összefoglal, legalább az egyik emlékezetes.",
      "A nyitás azonnal felkelti a figyelmet, a zárás erős, és visszautal a lényegre.",
    ],
  },
  topicFocus: {
    label: "Témához tartás",
    levels: [
      "A beszéd nem a témáról szól.",
      "Gyakran és hosszan elkalandozik.",
      "Többnyire a témánál marad, de van érezhető kitérő.",
      "Végig a témánál marad, legfeljebb egy rövid kitérővel.",
      "Minden mondat a témát szolgálja.",
    ],
  },
  pace: {
    label: "Beszédtempó",
    levels: [
      "A tempó miatt a beszéd nagy része követhetetlen vagy vontatott.",
      "Hosszabb szakaszokon zavaróan gyors vagy lassú.",
      "Elfogadható, de egyenletes, vagy helyenként kapkodó vagy vontatott.",
      "Kényelmesen követhető, és a tartalomhoz igazodva néha változik.",
      "Tudatosan váltakozik: a fontos részeknél lassít, máshol lendületet ad.",
    ],
  },
  tone: {
    label: "Hangszín és hangsúlyozás",
    levels: [
      "Teljesen monoton vagy alig hallható.",
      "Többnyire egyhangú, a hangsúlyok hiányoznak vagy rossz helyen vannak.",
      "Van némi változatosság, de a fontos szavak nem emelkednek ki.",
      "Élő hanghordozás, a kulcsszavak többsége hangsúlyos.",
      "A hang végig kifejező, a hangsúly és a hangerő erősíti a mondanivalót.",
    ],
  },
  articulation: {
    label: "Artikuláció",
    levels: [
      "A szavak nagy része nem érthető.",
      "Gyakran elmosódnak a szavak vagy a szóvégek.",
      "Érthető, de több helyen hadar, motyog vagy elnyeli a szóvégeket.",
      "Tisztán érthető, csak elvétve mosódik el egy-egy szó.",
      "Minden szó tiszta és könnyed, erőlködés nélkül.",
    ],
  },
  fluency: {
    label: "Gördülékenység",
    levels: [
      "Szinte minden mondat megakad.",
      "Gyakori megakadás, újrakezdés vagy töltelékszó, ami elvonja a figyelmet.",
      "Észrevehető megakadások és töltelékszavak, de a beszéd halad.",
      "Kevés töltelékszó, a szünetek többsége természetes.",
      "Folyamatos beszéd, a szünetek tudatosak, töltelékszó alig van.",
    ],
  },
  eyeContact: {
    label: "Szemkontaktus",
    levels: [
      "Szinte soha nem néz a kamerába.",
      "Többnyire máshová néz.",
      "Nagyjából az idő felében a kamerába néz, vagy gyakran elkalandozik a tekintete.",
      "Az idő nagy részében a kamerába néz, csak gondolkodáskor néz el.",
      "Végig természetes, kapcsolatot teremtő szemkontaktust tart.",
    ],
  },
  facialExpression: {
    label: "Arckifejezés",
    levels: [
      "Merev arc, vagy a mimika ellentmond a mondanivalónak.",
      "Alig változik az arckifejezése.",
      "Időnként megjelenik a mimika, de visszafogott vagy esetleges.",
      "Élénk mimika, amely többnyire illik a tartalomhoz.",
      "Az arca végig hitelesen kíséri és erősíti a mondanivalót.",
    ],
  },
  gestures: {
    label: "Kézhasználat",
    levels: [
      "A keze mozdulatlan, vagy végig zavaró mozdulatokat tesz.",
      "Ritkán gesztikulál, vagy a mozdulatok elvonják a figyelmet.",
      "Gesztikulál, de esetlegesen vagy ismétlődő mozdulatokkal.",
      "A mozdulatok többsége a magyarázatot segíti.",
      "Tudatos, változatos gesztusok, amelyek szemléltetik a mondanivalót.",
    ],
  },
  posture: {
    label: "Testtartás",
    levels: [
      "Görnyedt, elforduló vagy végig nyugtalan testtartás.",
      "Többnyire zárt vagy feszült, gyakran mocorog.",
      "Elfogadható tartás, időnként billeg vagy összeesik.",
      "Egyenes, nyitott tartás, kevés fölösleges mozgással.",
      "Végig nyugodt, nyitott és magabiztos jelenlét.",
    ],
  },
} as const satisfies Record<string, Criterion>;

export type CriterionId = keyof typeof CRITERIA;

export const CRITERION_IDS = Object.keys(CRITERIA) as CriterionId[];

export const AREAS = {
  content: {
    label: "Tartalom",
    weight: 25,
    criteria: ["clarity", "structure", "openingClosing", "topicFocus"],
  },
  delivery: {
    label: "Előadásmód",
    weight: 40,
    criteria: ["pace", "tone", "articulation", "fluency"],
  },
  nonverbal: {
    label: "Nonverbális",
    weight: 35,
    criteria: ["eyeContact", "facialExpression", "gestures", "posture"],
  },
} as const satisfies Record<
  string,
  { label: string; weight: number; criteria: readonly CriterionId[] }
>;

export type AreaId = keyof typeof AREAS;

export const AREA_IDS = Object.keys(AREAS) as AreaId[];
