const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../fitness-planner.html'), 'utf8');
const script = new vm.Script(html.match(/<script>([\s\S]+)<\/script>/)[1]);

// Run the real page, including its delegated events, without the external auth client.
function planner(today = '2026-12-03') {
  const nodes = {}, store = {}, events = {};
  const noop = () => {};
  const document = {
    addEventListener(type, fn) { (events[type] ??= []).push(fn); },
    querySelector(selector) {
      return nodes[selector] ??= {classList:{add:noop,remove:noop,toggle:noop},focus:noop,scrollIntoView:noop,showModal(){this.open=true}};
    },
    querySelectorAll: () => []
  };
  const context = vm.createContext({
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [today + 'T12:00:00'])); } },
    setTimeout: noop, clearTimeout: noop, confirm: () => false,
    URLSearchParams, location: {hash:'',search:''}, window: {addEventListener:noop,scrollTo:noop},
    localStorage: {getItem:key => store[key], setItem:(key,v) => {store[key]=v;}},
    document, click(dataset) {
      for (const fn of events.click) fn({target:{closest: () => ({dataset})}});
    }
  });
  script.runInContext(context);
  return code => vm.runInContext(code, context);
}
module.exports = {planner};
