const nominalTypes = {
  N: 'Noun', PN: 'Proper noun', ADJ: 'Adjective', PRON: 'Pronoun',
  DEM: 'Demonstrative', REL: 'Relative pronoun', T: 'Time adverb', LOC: 'Place adverb'
};
const cases = { NOM: 'Rafa', ACC: 'Nasb', GEN: 'Jarr' };
const times = { PERF: 'Past (perfect)', IMPF: 'Present-future (imperfect)', IMPV: 'Command (imperative)' };
const persons = { 1: 'First person', 2: 'Second person', 3: 'Third person' };
const numbers = { S: 'Single', D: 'Pair (dual)', P: 'Plural' };
const genders = { M: 'Masculine', F: 'Feminine' };
const families = {
  I: 'فَعَلَ', II: 'فَعَّلَ', III: 'فَاعَلَ', IV: 'أَفْعَلَ', V: 'تَفَعَّلَ',
  VI: 'تَفَاعَلَ', VII: 'اِنْفَعَلَ', VIII: 'اِفْتَعَلَ', IX: 'اِفْعَلَّ', X: 'اِسْتَفْعَلَ'
};
const implicitPronouns = {
  '1S': 'I', '1P': 'we', '2MS': 'you (masculine)', '2FS': 'you (feminine)',
  '2D': 'you two', '2MP': 'you (masculine plural)', '2FP': 'you (feminine plural)',
  '3MS': 'he', '3FS': 'she', '3D': 'they two', '3MP': 'they (masculine plural)', '3FP': 'they (feminine plural)'
};
const knownFeature = (features, names) => names[features.find(value => Object.hasOwn(names, value))];

function GrammarValue({ label, value, arabic }) {
  return <><dt>{label}</dt><dd lang={arabic && value ? 'ar' : undefined} dir={arabic && value ? 'rtl' : undefined}>{value || '—'}</dd></>;
}

const particles = {
  CONJ: 'Coordinating conjunction', SUB: 'Subordinating conjunction',
  P: 'Preposition', DET: 'Definite article', NEG: 'Negative particle',
  EMPH: 'Emphatic particle', INTG: 'Interrogative particle', RES: 'Restriction particle',
  ACC: 'Accusative particle', VOC: 'Vocative particle', FUT: 'Future particle',
  REM: 'Resumption particle', CIRC: 'Circumstantial particle', PRP: 'Purpose particle',
  RSLT: 'Result particle', SUP: 'Supplemental particle', EXP: 'Exceptive particle',
  EXH: 'Exhortation particle', AMD: 'Amendment particle', ANS: 'Answer particle',
  AVR: 'Aversion particle', CAUS: 'Causal particle', CERT: 'Particle of certainty',
  COND: 'Conditional particle', EQ: 'Equalization particle', EXL: 'Explanation particle',
  INC: 'Inceptive particle', INL: 'Quranic initials', INT: 'Particle of interpretation',
  PREV: 'Preventive particle', PRO: 'Prohibition particle', RET: 'Retraction particle',
  SUR: 'Surprise particle'
};

export default function Grammar({ word, detail }) {
  const segments = detail.grammar || detail.segments;
  const primary = segments.find(segment => segment.features.includes('STEM')) ||
    segments.find(segment => segment.pos !== 'DET') || segments[0];
  if (!primary) return <p>No grammar details are available.</p>;
  return <div className="qs-grammar-parts">
    <GrammarPart segment={primary} word={word.arabic} root={primary.root} lemma={primary.lemma} doer={detail.doer} definite={segments.some(segment => segment.pos === 'DET')} />
    {segments.map((segment, index) => segment === primary ? null :
      <section className="qs-grammar-part" key={index}>
        <h3>{segment.features.includes('PREFIX') ? 'Connected prefix' : segment.features.includes('SUFFIX') ? 'Connected suffix' : 'Connected word'}</h3>
        <GrammarPart segment={segment} word={segment.pos === 'DET' && segments[index - 1]?.pos === 'P' && segments[index - 1]?.features.includes('l:P+') ? 'ال' : segment.form} root={segment.root} lemma={segment.lemma} doer={segment.pos === 'V' ? detail.doer : null} />
      </section>)}
  </div>;
}

function GrammarPart({ segment, word, root, lemma, doer, definite = false }) {
  const features = segment?.features || [];
  const agreement = features.map(value => /^([123])?([MF])?([SDP])?$/.exec(value.replace(/^PRON:/, ''))).find(Boolean) || [];
  const [, person, gender, number] = agreement;
  const nominal = nominalTypes[segment?.pos];
  const verb = segment?.pos === 'V';
  const family = features.find(value => /^\([IVX]+\)$/.test(value))?.slice(1, -1) || 'I';
  const implicit = implicitPronouns[[person, gender, number].filter(Boolean).join('')] ||
    implicitPronouns[[person, number].filter(Boolean).join('')];
  const doerValue = doer?.implicit
    ? <>{implicit ? implicit + ' (implicit)' : 'Implicit'}{doer.text && <> · <span lang="ar" dir="rtl">{doer.text}</span></>}</>
    : doer?.text || 'Unavailable';
  return <>
    <dl className="qs-word-facts">
      <GrammarValue label="Word" value={word} arabic />
      <GrammarValue label="Root" value={root} arabic />
      <GrammarValue label="Lemma" value={lemma} arabic />
      <GrammarValue label="Type" value={verb ? 'Verb (fi‘l)' : nominal ? 'Ism' : 'Harf'} />
      {!nominal && !verb && <GrammarValue label="Detail" value={particles[segment.pos] || segment.pos} />}
      {nominal && <>
        <GrammarValue label="Detail" value={nominal} />
        <GrammarValue label="Status" value={knownFeature(features, cases)} />
        {segment.pos === 'PRON' && <GrammarValue label="Point of view" value={persons[person]} />}
        <GrammarValue label="Number" value={numbers[number]} />
        <GrammarValue label="Gender" value={genders[gender]} />
        <GrammarValue label="Form" value={segment.pos === 'PN' || features.includes('PROP') ? 'Proper' : definite || features.includes('DEF') ? 'Definite' : features.includes('INDEF') ? 'Indefinite' : null} />
      </>}
      {verb && <>
        <GrammarValue label="Time" value={knownFeature(features, times)} />
        <GrammarValue label="Point of view" value={persons[person]} />
        <GrammarValue label="Number" value={numbers[number]} />
        <GrammarValue label="Gender" value={genders[gender]} />
        <GrammarValue label="Position" value={features.includes('PASS') ? 'Passive' : 'Active'} />
        <GrammarValue label="Doer" value={doerValue} arabic={Boolean(doer?.text && !doer?.implicit)} />
        <GrammarValue label="Family" value={<>{family}{families[family] && <> · <span lang="ar" dir="rtl">{families[family]}</span></>}</>} />
      </>}
    </dl>
  </>;
}
