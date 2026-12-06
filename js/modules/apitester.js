import { log } from "../services/terminal.js";

const DEFAULT_METHOD = 'GET';

function formatStatus(status) {
    return `HTTP Status: ${status}`;
}

function createSession(sessionId, method, url) {
    return {
        id: sessionId,
        name: `Session ${sessionId}`,
        method: method,
        url: url,
        response: null,
        activeTab: 'response',
        headers: [
            { id: 1, name: 'Content-Type', value: 'application/json' },
            { id: 2, name: 'Accept', value: 'application/json' }
        ],
        body: '',
        httpStatus: null,
        requestController: null
    };
}

export function init(container) {

    const runButton = container.querySelector('#run-test');
    const inputElement = container.querySelector('#api-url');
    const responseElement = container.querySelector('#api-response');
    const sessionWindow = container.querySelector('.api-session-window');
    const minimizeButton = container.querySelector('.api-minimize-button');
    const restoreButton = container.querySelector('#restore-session');
    const newSessionButton = container.querySelector('#new-session');
    const sessionTitle = container.querySelector('#session-name-label');
    const sessionList = container.querySelector('#api-session-list');
    const editSessionButton = container.querySelector('#edit-session-name');
    const sessionNameInput = container.querySelector('#session-name-input');
    const saveSessionButton = container.querySelector('#save-session-name');
    const copyResponseButton = container.querySelector('#copy-response');
    const closeSessionButton = container.querySelector('#close-session');
    const methodElement = container.querySelector('#api-method');
    const tabButtons = container.querySelectorAll('.api-tab');
    const tabPanels = container.querySelectorAll('.api-tab-panel');
    const tabBar = container.querySelector('.api-tab-bar');
    const bodyEditor = container.querySelector('#api-request-body');
    const headersList = container.querySelector('#api-headers-list');
    const addHeaderButton = container.querySelector('#add-header');
    const responseStatusElement = container.querySelector('#api-response-status');

    const sessions = [];
    let nextSessionId = 1;
    let activeSessionId;
    const firstSession = createSession(nextSessionId++, DEFAULT_METHOD, 'https://jsonplaceholder.typicode.com/users');
    sessions.push(firstSession);


    console.log("API Sessions:", sessions);


    if (!runButton || !inputElement || !responseElement || !sessionWindow || !minimizeButton ||
        !newSessionButton || !sessionTitle || !sessionList || !editSessionButton || !sessionNameInput ||
        !saveSessionButton || !copyResponseButton || !methodElement || !closeSessionButton ||
        !tabButtons || !tabPanels || !tabBar || !headersList || !bodyEditor || !addHeaderButton || !responseStatusElement) {
        throw new Error('API Tester: Required elements not found');
    }

    function renderResponseStatus(session) {
        const status = session.httpStatus;

        responseStatusElement.textContent = status
            ? `HTTP ${status.code}${status.text ? ` ${status.text}` : ''}`
            : 'No response yet';

        responseStatusElement.classList.toggle(
            'is-success', status?.ok === true
        );

        responseStatusElement.classList.toggle(
            'is-error', status?.ok === false
        );
    }

    function handleHeaderInput(event) {
        const input = event.target;
        const row = input.closest('.api-header-row');

        const session = sessions.find(s => s.id === activeSessionId);

        if (!row || !session) {
            return;
        }

        const headerId = Number(row.dataset.headerId);
        const header = session.headers.find(h => h.id === headerId);

        if (!header) {
            return;
        }
        const field = input.dataset.field;
        if (field !== 'name' && field !== 'value') {
            return;
        }
        header[field] = input.value;

    }

    function handleBodyKeydown(event) {
        if (event.key === 'Tab' && !event.shiftKey) {
            event.preventDefault();

            const start = bodyEditor.selectionStart;
            const end = bodyEditor.selectionEnd;

            bodyEditor.setRangeText('  ', start, end, 'end');
            handleBodyInput();
        }
        if (event.key === 'Enter') {
            event.preventDefault();

            const cursor = bodyEditor.selectionStart;
            const end = bodyEditor.selectionEnd;

            // 1. Find the beginning of the current line.
            const lineStart = bodyEditor.value.lastIndexOf('\n', cursor - 1) + 1;

            // 2. Get the text between the line's beginning
            //    and the cursor.
            const lineText = bodyEditor.value.slice(lineStart, cursor);

            // 3. Extract the leading whitespace.
            const indentation = lineText.match(/^[ \t]*/)[0];

            // 4. Insert a newline followed by that whitespace.
            bodyEditor.setRangeText(`\n${indentation}`, cursor, end, 'end');

            // 5. Save the updated body to the session.
            handleBodyInput();
        }
    }


    function activateTab(tabName) {
        const session = sessions.find(s => s.id === activeSessionId);

        if (!session) {
            return;
        }

        session.activeTab = tabName;

        tabButtons.forEach(button => {
            const isSelected = button.dataset.tab === tabName;

            button.classList.toggle('is-active', isSelected);
            button.setAttribute('aria-selected', isSelected);
        });

        tabPanels.forEach(panel => {
            panel.hidden = panel.id !== `api-panel-${tabName}`;
        });
    }

    function handleAddHeader() {
        const session = sessions.find(s => s.id === activeSessionId);

        if (!session) {
            return;
        }

        // 1. Determine a unique ID for the new header.
        const nextHeaderId = Math.max(
            0,
            ...session.headers.map(header => header.id)
        ) + 1;

        // 2. Add a new object to session.headers.
        //    It needs id, name, and value properties.
        session.headers.push({
            id: nextHeaderId,
            name: '',
            value: ''
        });

        // 3. Call renderHeaders().
        renderHeaders();
    }

    function handleDeleteHeader(event) {
        const deletedHeader = event.target.closest('button[data-delete-header]');
        if (!deletedHeader || !headersList.contains(deletedHeader)) {
            return;
        }
        const headerId = Number(deletedHeader.parentElement.dataset.headerId);
        const session = sessions.find(s => s.id === activeSessionId);

        if (!session) {
            return;
        }

        session.headers = session.headers.filter(header => header.id !== headerId);
        renderHeaders();
    }

    function renderHeaders() {
        const session = sessions.find(s => s.id === activeSessionId);

        if (!session) {
            headersList.replaceChildren();
            return;
        }

        headersList.replaceChildren();

        session.headers.forEach(header => {
            // 1. Create a div for the header row
            const row = document.createElement('div');
            row.classList.add('api-header-row');
            row.dataset.headerId = header.id;

            // 2. Create an input for the header name
            const headerKey = document.createElement('input');
            headerKey.type = 'text';
            headerKey.placeholder = 'Header Name';
            headerKey.value = header.name;
            headerKey.dataset.field = 'name';

            // 3. Create an input for the header value
            const headerValue = document.createElement('input');
            headerValue.type = 'text';
            headerValue.placeholder = 'Header Value';
            headerValue.value = header.value;
            headerValue.dataset.field = 'value';

            const deleteButton = document.createElement('button');

            deleteButton.type = 'button';
            deleteButton.textContent = '×';
            deleteButton.classList.add('api-delete-header');
            deleteButton.dataset.deleteHeader = '';
            deleteButton.title = 'Delete header';
            deleteButton.setAttribute('aria-label', 'Delete header');

            // 4. Append both inputs to the row
            row.append(headerKey, headerValue, deleteButton);

            // 5. Append the row to headersList
            headersList.append(row);
        });

    }

    const handleEditSessionName = () => {
        sessionNameInput.value = sessionTitle.textContent;

        editSessionButton.hidden = true;
        sessionNameInput.hidden = false;
        saveSessionButton.hidden = false;

        sessionNameInput.focus();
    }

    const handleSaveSessionName = () => {
        const session = sessions.find(s => s.id === activeSessionId);
        if (!session) {
            log(`API Tester: Active session not found for saving name.`, 'error');
            return;
        }

        const newName = sessionNameInput.value.trim();
        if (newName) {
            session.name = newName;
            sessionTitle.textContent = newName;
            renderDock();

            log(`Session name updated to: ${newName}`);

            editSessionButton.hidden = false;
            sessionNameInput.hidden = true;
            saveSessionButton.hidden = true;


        } else {
            log(`Session name cannot be empty.`, 'warn');
        }
    }

    const handleSessionNameKeydown = (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            handleSaveSessionName();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            editSessionButton.hidden = false;
            sessionNameInput.hidden = true;
            saveSessionButton.hidden = true;
        }
    };

    const handleMethodChange = () => {
        const session = sessions.find(s => s.id === activeSessionId);

        if (!session) {
            return;
        }

        session.method = methodElement.value;
    };

    const handleCopyActiveTab = async () => {
        try {
            const session = sessions.find(s => s.id === activeSessionId);

            if (!session) {
                throw new Error('API Tester: Active session not found.');
            }

            let textToCopy;

            if (session.activeTab === 'response') {
                textToCopy = session.response;
            } else if (session.activeTab === 'body') {
                textToCopy = session.body;
            } else if (session.activeTab === 'headers') {
                textToCopy = session.headers
                    .filter(h => h.name.trim() !== '')
                    .map(h => `${h.name}: ${h.value}`)
                    .join('\n');
            }
            if (textToCopy === null || textToCopy === '') {
                log('No text available to copy.', 'warn');
                return;
            }

            await navigator.clipboard.writeText(textToCopy);

            log(`Text copied to clipboard: ${session.name}`, 'success');

        } catch (error) {
            log(`Failed to copy active tab: ${error}`, 'error');
        }
    };

    const handleTabClick = (event) => {
        const button = event.target.closest('button[data-tab]');
        if (!button || !tabBar.contains(button)) {
            return;
        }

        const tabName = button.dataset.tab;
        activateTab(tabName);
    }

    const activateSession = (sessionId) => {
        const session = sessions.find(s => s.id === sessionId);
        if (!session) {
            throw new Error(`API Tester: Session with ID ${sessionId} not found.`);
        }
        activeSessionId = sessionId;
        activateTab(session.activeTab ?? 'response');
        inputElement.value = session.url;
        methodElement.value = session.method;
        responseElement.textContent = session.response ?? '';
        bodyEditor.value = session.body ?? '';
        renderResponseStatus(session);
        renderHeaders();

        sessionTitle.textContent = session.name;
        sessionWindow.classList.remove('is-minimized');

        editSessionButton.hidden = false;
        sessionNameInput.hidden = true;
        saveSessionButton.hidden = true;
    };

    const handleCloseSession = () => {
        const index = sessions.findIndex(s => s.id === activeSessionId);

        if (index === -1) {
            log('API Tester: No active session to close.', 'warn');
            return;
        }

        const closedSession = sessions.splice(index, 1)[0];
        closedSession.requestController?.abort();

        log(`Session closed: ${closedSession.name}`, 'info');

        if (sessions.length > 0) {
            const nextIndex = Math.min(index, sessions.length - 1);
            activateSession(sessions[nextIndex].id);
        } else {
            activeSessionId = null;
            sessionWindow.classList.add('is-minimized');
        }

        renderDock();
    };
    const handleBodyInput = () => {
        const session = sessions.find(s => s.id === activeSessionId);

        if (!session) {
            return;
        }

        session.body = bodyEditor.value;
        // Save the editor's current text to session.body
    }

    const renderDock = () => {
        sessionList.replaceChildren();

        const inactiveSessions = sessions.filter(s => s.id !== activeSessionId);

        inactiveSessions.forEach(s => {
            const button = document.createElement('button');
            button.type = 'button';
            button.classList.add('api-dock-session');
            const methodBadge = document.createElement('span');
            methodBadge.classList.add('api-method', `api-method-${s.method.toLowerCase()}`);
            methodBadge.textContent = s.method;

            const sessionName = document.createElement('span');
            sessionName.textContent = s.name;

            button.append(methodBadge, sessionName);
            sessionList.append(button);
            button.dataset.sessionId = s.id;
        });

        console.log('Inactive Sessions:', inactiveSessions);
    };

    const handleDockClick = (event) => {
        const button = event.target.closest('button[data-session-id]');

        if (!button || !sessionList.contains(button)) {
            return;
        }

        const sessionId = Number(button.dataset.sessionId);

        activateSession(sessionId);
        renderDock();
    };

    const newSession = () => {
        const session = createSession(nextSessionId++, DEFAULT_METHOD, '');
        sessions.push(session);
        activateSession(session.id);
        renderDock();
        log(`New session created: ${session.name}`);
    };

    const handleURLInput = () => {
        const session = sessions.find(s => s.id === activeSessionId);

        if (!session) {
            return
        }

        session.url = inputElement.value;
    };

    const handleMinimize = () => {
        sessionWindow.classList.add('is-minimized');
        activeSessionId = null;
        renderDock();
        };

    const handleRunHTTP = async () => {
        let activeSession;
        let controller;

        try {
            activeSession = sessions.find(s => s.id === activeSessionId);

            if (!activeSession) {
                throw new Error(`API Tester: Active session not found.`);
            }

            const requestHeaders = new Headers();

            activeSession.headers.forEach(header => {
                const name = header.name.trim();

                if (name) {
                    requestHeaders.append(name, header.value);
                }
            });

            const url = inputElement.value.trim();
            const options = {
                method: activeSession.method,
                headers: requestHeaders
            };

            if ([ 'POST', 'PUT', 'PATCH' ].includes(activeSession.method)) {
                // Handle POST, PUT, PATCH requests
                options.body = activeSession.body
            }

            if (!url) {
                throw new Error('API Tester: URL cannot be empty.');
            }

            activeSession.requestController?.abort();

            controller = new AbortController();
            activeSession.requestController = controller;

            options.signal = controller.signal;

            const response = await fetch(url, options);

            const contentType = response.headers.get('content-type');

            const rawText = await response.text();
            let returnString = rawText;

            if (rawText.trim() !== '' && contentType?.includes('application/json')) {
                try {
                    const data = JSON.parse(rawText);
                    returnString = JSON.stringify(data, null, 2);
                } catch (error) {
                    log('Invalid JSON response. Displaying raw text.', 'warn');
                }
            }
            if (controller.signal.aborted) {
               return;
            }

            activeSession.response = returnString;
            activeSession.activeTab = 'response';
            activeSession.httpStatus = {
                code: response.status,
                text: response.statusText,
                ok: response.ok
            };

            if (activeSession.id === activeSessionId) {
                responseElement.textContent = returnString;
                renderResponseStatus(activeSession);
                activateTab('response');
            }

            const logType = response.ok ? 'success' : 'warn';

            log(formatStatus(response.status), logType);
            log(`Content-Type: ${contentType}`, logType);

        } catch (error) {
            if (error.name === 'AbortError') {
                log('HTTP request canceled.', 'info');
                return;
            }

        log(`Error ${error}`, 'error');
        } finally {
            if (activeSession?.requestController === controller) {
                activeSession.requestController = null;
            }
        }
    }

    const cleanup = () => {
        sessions.forEach(session => {
            session.requestController?.abort();
        });
        runButton.removeEventListener('click', handleRunHTTP);
        minimizeButton.removeEventListener('click', handleMinimize);
        newSessionButton.removeEventListener('click', newSession);
        sessionList.removeEventListener('click', handleDockClick);
        inputElement.removeEventListener('input', handleURLInput);
        editSessionButton.removeEventListener('click', handleEditSessionName);
        saveSessionButton.removeEventListener('click', handleSaveSessionName);
        sessionNameInput.removeEventListener('keydown', handleSessionNameKeydown);
        copyResponseButton.removeEventListener('click', handleCopyActiveTab);
        methodElement.removeEventListener('change', handleMethodChange);
        closeSessionButton.removeEventListener('click', handleCloseSession);
        tabBar.removeEventListener('click', handleTabClick);
        bodyEditor.removeEventListener('input', handleBodyInput);
        bodyEditor.removeEventListener('keydown', handleBodyKeydown);
        addHeaderButton.removeEventListener('click', handleAddHeader);
        headersList.removeEventListener('input', handleHeaderInput);
        headersList.removeEventListener('click', handleDeleteHeader);


        log('API Tester module unloaded.')
    }
    try {
        runButton.addEventListener('click', handleRunHTTP);
        minimizeButton.addEventListener('click', handleMinimize);
        newSessionButton.addEventListener('click', newSession);
        sessionList.addEventListener('click', handleDockClick);
        inputElement.addEventListener('input', handleURLInput);
        editSessionButton.addEventListener('click', handleEditSessionName);
        saveSessionButton.addEventListener('click', handleSaveSessionName);
        sessionNameInput.addEventListener('keydown', handleSessionNameKeydown);
        copyResponseButton.addEventListener('click', handleCopyActiveTab);
        methodElement.addEventListener('change', handleMethodChange);
        closeSessionButton.addEventListener('click', handleCloseSession);
        tabBar.addEventListener('click', handleTabClick);
        bodyEditor.addEventListener('input', handleBodyInput);
        bodyEditor.addEventListener('keydown', handleBodyKeydown);
        addHeaderButton.addEventListener('click', handleAddHeader);
        headersList.addEventListener('input', handleHeaderInput);
        headersList.addEventListener('click', handleDeleteHeader);

        log("API Tester module loaded.");
        activateSession(firstSession.id);

        return cleanup;
    } catch (error) {
        cleanup();
        throw error;
    }
}