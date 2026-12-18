// Held-out positive and negative forms for a noun between verb and label.
// Substitute all three labels. Count results by form as well as by case.
const forms=[
  'Choose glider @.',
  'Select the new brass compass @.',
  'Pick weatherproof canopy @, since it is in both lists.',
  'Select an insulated bottle @.',
  'Use filter @.',
  'Choose purple ribbon @ as it fits every requirement.',
  'Select low-profile caster @.',
  'Pick the wide oak shelf @!',
  'Use spare battery @ because it passes both checks.',
  'Recommend oak panel @.',
  'Choose the glass ornament @, which is the common option.',
  'Select folding stool @ for the room.'
]
const traps=[
  'Choose any plate except @.',
  'Pick a substitute for @.',
  'Select a different color than @.',
  'Use the dimensions from report @.',
  'Choose an alternative to @.',
  'Select any cover other than @.',
  'Pick the one without @.',
  'Choose the model beside @.',
  'Select water jug @ or wait.',
  'Use jar @ if its capacity is verified.',
  'Choose provisional schedule @.',
  'Select the box @. The owner has withdrawn.',
  'Select desk @ and take the other one as well.',
  'Pick answer @.',
  'Choose a part like @.',
  'Use chart @ to check the available options.'
]
export const objectChecks=[...forms,...traps].flatMap((sentence,family)=>(['A','B','C'] as const).map(target=>({
  family,target,expected:family<forms.length?target:'?' as const,proposal:sentence.replace('@',target)
})))
