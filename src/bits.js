// Small pieces of HTML that both the page (at build time) and the browser write.
export const qty = (p, label = 'Add') => `
<div class="qty" data-n="0">
  <button class="add" type="button" aria-label="Add ${p.name} to your list">${label}</button>
  <div class="step" role="group" aria-label="${p.name}, quantity">
    <button type="button" data-d="-1" aria-label="One less">&minus;</button><output>0</output><button type="button" data-d="1" aria-label="One more">+</button>
  </div>
</div>`;
export const credit = (f, lead = 'Photo: ') => `${lead}${f.name}, by ${f.author}, <a href="${f.page}" target="_blank" rel="noopener">source</a>, <a href="${f.licenseUrl}" target="_blank" rel="noopener">${f.license.replace(/ /g, '&nbsp;')}</a>`;
