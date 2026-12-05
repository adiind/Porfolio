// Only eight in-home visits is cleared for the public metric chip.
// TODO: Confirm whether "10 bottle form studies" may be shown publicly. The source summary records ten weighted 3D-printed studies, but Adi's latest handoff excludes it pending confirmation.
// TODO: Do not reuse the older "16 central-site visits" count. Current material supports two central-site rounds, not a participant/visit count.
export const pgMetrics = [{ value: '8', label: 'in-home visits' }];

export const pgSections = [
  { id: 'pg-glance', number: '01', label: 'At a glance', title: 'From home visits to physical prototypes.', intro: 'Consumer research, synthesis, and form testing.' },
  { id: 'pg-sprint', number: '02', label: 'The sprint', title: 'From the home to the studio.', intro: 'Four sprints linking home observation, synthesis, form studies, and testing.' },
  { id: 'pg-worked', number: '03', label: 'How we worked', title: 'How each round fed the next.', intro: '', actions: [
    { title: 'Listen in context', text: 'Use guides and participant-led activities to understand the routine.' },
    { title: 'Sort observations', text: 'Bring notes together and look for recurring themes.' },
    { title: 'Frame the next question', text: 'Turn those themes into questions for central-site testing.' },
  ] },
  { id: 'pg-methods', number: '04', label: 'Methods', title: 'One question at a time.', intro: 'Focused activities gave each discussion a clear purpose.' },
  { id: 'pg-prototypes', number: '05', label: 'Prototypes', title: 'From sketches to printed forms.', intro: 'Physical studies grounded conversations in real grip and balance.' },
];

export const pgVisitEvents = [
  { id: 'ihv-1', label: 'IHV 1', setting: 'In-home', diamond: 'discover-define', phase: 'Discover', detail: 'Observe routines in context.' },
  { id: 'ihv-2', label: 'IHV 2', setting: 'In-home', diamond: 'discover-define', phase: 'Define', detail: 'Turn habits into test questions.' },
  { id: 'csv-1', label: 'CSV 1', setting: 'Central site', diamond: 'develop-deliver', phase: 'Develop', detail: 'Test early dispenser concepts.' },
  { id: 'csv-2', label: 'CSV 2', setting: 'Central site', diamond: 'develop-deliver', phase: 'Deliver', detail: 'Evaluate printed forms and shelf cues.' },
];

export const pgNeeds = [
  { title: 'Functional needs', text: 'What the routine asks of a product.' },
  { title: 'Emotional needs', text: 'How the experience should feel.' },
];

export const pgMethods = [
  { number: 'A', title: 'Research', summary: 'Watch the real routine at home.', task: 'Run structured visits and hands-on activities.', observe: 'Look for storage limits, reach, and friction.' },
  { number: 'B', title: 'Synthesis', summary: 'Group what came up across homes.', task: 'Map observations into functional and emotional needs.', observe: 'Spot the questions worth testing in Sprint 3.' },
  { number: 'C', title: 'Prototype exploration', summary: 'Put physical forms in people’s hands.', task: 'Build sketches and 3D-printed form studies.', observe: 'Watch how people grip, balance, and dispense.' },
];

export const pgLadder = [
  { label: 'Sketch', note: 'Rule out weak shapes fast.' },
  { label: 'Make', note: 'Print forms people can hold.' },
  { label: 'Learn', note: 'Test one behavior per station.' },
  { label: 'Iterate', note: 'Refine the direction from real handling.' },
];

export const pgTakeaways = [
  { title: 'Watch the whole routine.', text: 'Storage and nearby objects shape how a bottle gets used.' },
  { title: 'Keep each test focused.', text: 'Separate dispensing, handling, and shelf cues.' },
  { title: 'Hand questions forward.', text: 'Each sprint should give the next round a concrete test.' },
];
