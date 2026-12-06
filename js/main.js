import { log, clearTerminal } from './services/terminal.js';

const moduleRegistry = {
    home: {
        html: '/pages/home.html',
    },
    apitester: {
        html: '/pages/apitester.html',
        script: '/js/modules/apitester.js',
    },
    json: {
        html: '/pages/json.html'
    }
};
let activeCleanup = null;
let navigationVersion = 0;

async function loadModule(page) {
    const myVersion = ++navigationVersion;
    try {
        let modulePath;
        if (Object.hasOwn(moduleRegistry, page)) {
            modulePath = moduleRegistry[page].html;
        } else {
            modulePath = '/pages/not-found.html';
        }
        const response = await fetch(modulePath);
        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}: ${response.statusText}`);
        }

        const html = await response.text();

        if (myVersion !== navigationVersion) {
            return;
        }

        cleanupActiveModule();

        const moduleContent = document.querySelector('#module-content');
        moduleContent.innerHTML = html;

        if (moduleRegistry[page]?.script) {
            const toolModule = await import(moduleRegistry[page].script);

            if (myVersion !== navigationVersion) {
                console.debug(`Outdated navigation ignored: ${myVersion} != ${navigationVersion}`);
                return;
            }

            if (typeof toolModule.init !== 'function') {
                throw new Error(`Module ${page} does not export an init function`);
            }

            const cleanup = toolModule.init(moduleContent);
            if (typeof cleanup !== 'function') {
                throw new Error(`Module ${page} init() must return a cleanup function`);
            }

            activeCleanup = cleanup;
        }
    } catch (error) {
        if (myVersion !== navigationVersion) {
            return;
        }

        cleanupActiveModule();

        console.error('Failed to load content: ', error);

        document.querySelector('#module-content').textContent = `Unable to load the requested module. Please try again later.`;
    }
}

function cleanupActiveModule() {
    const cleanup = activeCleanup;
    activeCleanup = null;
    if (typeof cleanup === 'function') {
        try {
            cleanup();
        } catch (error) {
            console.error('Module cleanup failed:', error);
        }
    }
}

function getCurrentPage() {
    return window.location.pathname.slice(1) || 'home';
}


loadModule(getCurrentPage());

const sidebar = document.querySelector('.sidebar');
sidebar.addEventListener('click', async (event) => {
    const link = event.target.closest('a[data-page]');
    if (!link ||
        !sidebar.contains(link) ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
    ) {
        return;
    } else {
        event.preventDefault();
        history.pushState(null, '', link.getAttribute('href'));
        await loadModule(getCurrentPage());
    }
})

window.addEventListener('popstate', () => {
    loadModule(getCurrentPage());
});

const toggleTools = document.querySelector('#toggle-tools');

toggleTools.addEventListener('click', () => {
    const collapsed = document.body.classList.toggle('tools-collapsed');

    toggleTools.setAttribute('aria-expanded', String(!collapsed));
});

const toggleTerminal = document.querySelector('#toggle-terminal');

toggleTerminal.addEventListener('click', () => {
    const collapsed = document.body.classList.toggle('terminal-collapsed');

    toggleTerminal.setAttribute('aria-expanded', String(!collapsed));
});

const clearButton = document.querySelector('#clear-terminal');
clearButton.addEventListener('click', clearTerminal);

log('Terminal ready.');