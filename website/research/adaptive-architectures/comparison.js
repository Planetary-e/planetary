// Use the visible results tables as the chart's only data source.
const profile = document.querySelector('#profile');
const measure = document.querySelector('#measure');
const chart = document.querySelector('#chart');
const numbers = document.querySelector('#numbers');
const tables = numbers.querySelectorAll('table');

function compare() {
  const table = tables[profile.selectedIndex];
  const column = measure.selectedIndex + 1;
  const rows = [...table.tBodies[0].rows];
  const values = rows.map(row => Number(row.cells[column].textContent.replaceAll(',', '')));
  const tasks = profile.selectedIndex === 0 ? 36 : 12;
  const max = column === 1 ? tasks : Math.max(...values);
  const title = document.createElement('p');
  title.textContent = profile.value + ' · ' + measure.value + ' across ' + tasks + ' evaluations';
  chart.replaceChildren(title);

  rows.forEach((row, i) => {
    const line = document.createElement('div');
    line.className = 'series';
    const name = document.createElement('span');
    name.textContent = row.cells[0].textContent;
    const track = document.createElement('span');
    track.className = 'bar';
    const bar = document.createElement('span');
    bar.style.width = (100 * values[i] / max) + '%';
    track.append(bar);
    const value = document.createElement('strong');
    value.textContent = row.cells[column].textContent + (column === 1 ? '/' + tasks : '');
    line.append(name, track, value);
    chart.append(line);
  });
}
profile.addEventListener('change', compare);
measure.addEventListener('change', compare);
window.addEventListener('pageshow', compare);
compare();
numbers.open = false;
document.querySelector('#benchmark').hidden = false;
