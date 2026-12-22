// A contract's rule as a small picture (src/thumbs.js), with the mark of its
// kind standing at the same size until the picture is ready.

import { contractGlyph, h } from '../../dom.js';
import { thumbFor } from '../../thumbs.js';

export const picture = (name, kind, size = 44) => h('span', { class: `mpic kind--${kind}`, style: `width:${size}px;height:${size}px`, 'aria-hidden': 'true' }, contractGlyph(kind), thumbFor(name, { size, label: false }));
