const MAX_TERMINAL_LINES = 1000;

function getTimestamp() {
    return new Date().toLocaleString('en-GB', {
        timeZone: 'America/New_York',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

export function log(message, type = 'info') {
    const timestamp = getTimestamp();
    const terminalMessage = `[${timestamp}] [${type.toUpperCase()}] ${message}`;

    const terminalOutput = document.querySelector('.terminal-output');

    const line = document.createElement('div');

    line.classList.add('terminal-line', `terminal-${type}`);

    line.textContent = terminalMessage;

    const distanceFromBottom =
    terminalOutput.scrollHeight -
    terminalOutput.clientHeight -
    terminalOutput.scrollTop;

    const shouldAutoScroll = distanceFromBottom <= 20;

    terminalOutput.append(line);

    while (terminalOutput.children.length > MAX_TERMINAL_LINES) {
        terminalOutput.firstElementChild.remove();
    }

    if (shouldAutoScroll) {
        terminalOutput.scrollTop = terminalOutput.scrollHeight;
    }
    console.log(terminalMessage);
}

export function clearTerminal() {
    const terminalOutput = document.querySelector('.terminal-output');
    terminalOutput.replaceChildren();
}