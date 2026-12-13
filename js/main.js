// itsfinalism · router
//   /            → home (landing.js)
//   /g/<code>    → a group's board (group.js)
import {showLanding} from './landing.js';
import {startGroup} from './group.js';

const g=location.pathname.match(/^\/g\/([a-z0-9]{6,12})\/?$/i);
const q=(new URLSearchParams(location.search).get('g')||'').toLowerCase();

if(g)startGroup(g[1].toLowerCase());
else if(/^[a-z0-9]{6,12}$/.test(q))startGroup(q);
else showLanding();
