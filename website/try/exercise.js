const exercise = document.querySelector('.exercise');
const review = document.querySelector('#review');
const received = document.querySelector('#received');
const drawing = document.createElement('li');
drawing.textContent = 'Cy · Drawing';
let delivered = false;

function sortDrawing() {
  const needsReview = exercise.querySelector('input:checked').value === 'review';
  review.hidden = delivered || !needsReview;
  if (delivered) drawing.remove();
  else document.querySelector(needsReview ? '#review ul' : '#waiting').append(drawing);
  received.textContent = delivered ? 'Undo delivery' : 'Mark drawing received';
  exercise.querySelector('.summary').textContent = delivered
    ? 'Drawing received. Cy’s commitment is complete.'
    : needsReview
      ? 'Cy’s update is ready for you to check. The drawing is still due.'
      : 'The drawing is still due. Cy stays on your waiting list.';
}

exercise.addEventListener('change', sortDrawing);
received.addEventListener('click', () => {
  delivered = !delivered;
  sortDrawing();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) exercise.querySelector('[value="open"]').checked = true;
  sortDrawing();
});
sortDrawing();
exercise.hidden = false;
