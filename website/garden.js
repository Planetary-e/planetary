const outcomes = {
  yes: ['Friday at 10 works for both.', 'Inés can ask Leo for a meeting point to share with Ana. The address stays private until he agrees.'],
  change: ['Tuesday needs a new agreement.', 'Leo only offered Friday. Inés can ask him about Tuesday before promising the school a visit.'],
  decline: ['The school visit is on hold.', 'Ana’s class is out for this term. Inés can plan a neighbours’ planting day with Leo and leave Ana off the follow-up list.']
};
function updatePlan() {
  const [result, next] = outcomes[document.querySelector('[name="reply"]:checked').value];
  document.querySelector('#result').textContent = result;
  document.querySelector('#next').textContent = next;
}
document.querySelector('fieldset').addEventListener('change', updatePlan);
window.addEventListener('pageshow', updatePlan);
