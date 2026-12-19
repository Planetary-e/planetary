// Supervisor-only fixtures. Only the goal and option names are shared.
// Each person independently rules out one option using a different fact.
export const cases=[
  {domain:'online',goal:'Choose a format for our online field guide',
    labels:['Accessible HTML','Video course','Interactive map','Print PDF'],
    facts:['Alex cannot host maps','Lee cannot edit video','Sam needs reflowable text and excludes print PDF'],
    alex:'ABD',lee:'ACD',sam:'ABC',key:'A'},
  {domain:'offline',goal:'Choose a place for a neighborhood seed swap',
    labels:['School hall','Library patio','Railway garden','Museum steps'],
    facts:['Alex cannot get the school key','Lee needs step-free entry and excludes the steps','Sam lacks garden access'],
    alex:'BCD',lee:'ABC',sam:'ABD',key:'B'},
  {domain:'exchange',goal:'Shortlist a fictional used desk offer for inspection',
    labels:['Oak, €80 delivered','Pine, €45 collection','Birch, €60 delivered','Steel, €55 delivered'],
    facts:['Alex has a €65 cap','Lee cannot arrange collection','Sam confirms all but steel fit the lift'],
    alex:'BCD',lee:'ACD',sam:'ABC',key:'C'},
  {domain:'decision',goal:'Recommend a use for the association room',
    labels:['Tool library','Film club','Quiet reading','Language circle'],
    facts:['Alex excludes film screenings','Lee excludes silent sessions','Sam excludes storage for tools'],
    alex:'ACD',lee:'ABD',sam:'BCD',key:'D'}
]
