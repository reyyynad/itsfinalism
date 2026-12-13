// itsfinalism · router
//   /            → home (landing.js)
//   /study       → study with a stranger (focus.js)
//   /g/<code>    → a group's board (group.js)
import {showLanding} from './landing.js';
import {startGroup} from './group.js';
import {startFocus} from './focus.js';

const path=location.pathname;
const g=path.match(/^\/g\/([a-z0-9]{6,12})\/?$/i);
const q=(new URLSearchParams(location.search).get('g')||'').toLowerCase();

if(/^\/study\/?$/.test(path))startFocus();
else if(g)startGroup(g[1].toLowerCase());
else if(/^[a-z0-9]{6,12}$/.test(q))startGroup(q);
else showLanding();
