const LINK_SHEET_ID = '1ihZwegMFZQWPWj7v07Q_PCP6SKa6Yhjteap-R2kYww8';
const MAINTENANCE_SHEET_ID = '1Q-k8Tn_5VnabgVcCRs6QcEVDkfsQdNE7B8Jo9B1GQnI';
const LINK_SHEET_URL = `https://docs.google.com/spreadsheets/d/${LINK_SHEET_ID}/gviz/tq?tqx=out:json`;
const MAINTENANCE_SHEET_URL = `https://docs.google.com/spreadsheets/d/${MAINTENANCE_SHEET_ID}/gviz/tq?tqx=out:json`;

async function checkMaintenance() {
    try {
        const response = await fetch(MAINTENANCE_SHEET_URL);
        const text = await response.text();
        
        const jsonText = text.substring(47).slice(0, -2);
        const data = JSON.parse(jsonText);
        
        const rows = data.table.rows;
        if (rows && rows.length > 0) {
            const row = rows[0].c;
            const status = row[0] && row[0].v ? row[0].v : 0;
            const reason = row[1] && row[1].v ? row[1].v : 'Under Maintenance';
            const note = row[2] && row[2].v ? row[2].v : 'The site will be back online shortly. Thank you for your patience!';
            
            return {
                isMaintenance: status == 1,
                reason: reason,
                note: note
            };
        }
        
        return { isMaintenance: false };
    } catch (error) {
        console.error('Error checking maintenance:', error);
        return { isMaintenance: false };
    }
}

async function fetchCurrentLink() {
    try {
        const response = await fetch(LINK_SHEET_URL);
        const text = await response.text();
        
        const jsonText = text.substring(47).slice(0, -2);
        const data = JSON.parse(jsonText);
        
        const rows = data.table.rows;
        if (rows && rows.length > 0) {
            const linkCell = rows[0].c[0];
            if (linkCell && linkCell.v) {
                const link = linkCell.v.trim();
                if (link.startsWith('http://') || link.startsWith('https://')) {
                    return link;
                }
            }
        }
        
        throw new Error('Invalid link format in sheet');
    } catch (error) {
        console.error('Error fetching link:', error);
        throw error;
    }
}

function createFreshIframe() {
    const existingIframe = document.getElementById('content-frame');
    if (existingIframe) {
        existingIframe.remove();
    }
    
    const iframe = document.createElement('iframe');
    iframe.id = 'content-frame';
    iframe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;border:none;opacity:0;visibility:hidden;pointer-events:none;z-index:-9999;';
    
    iframe.addEventListener('error', function(e) {
        e.preventDefault();
        e.stopPropagation();
        return false;
    }, true);
    
    document.body.appendChild(iframe);
    return iframe;
}

async function loadContent() {
    const loaderScreen = document.querySelector('.loader-screen');
    const maintenanceContainer = document.querySelector('.maintenance-container');
    const errorContainer = document.querySelector('.error-container');
    let hasLoaded = false;
    let hasError = false;
    
    try {
        const maintenanceStatus = await checkMaintenance();
        
        if (maintenanceStatus.isMaintenance) {
            hideLoader();
            showMaintenance(maintenanceStatus.reason, maintenanceStatus.note);
            return;
        }
        
        const link = await fetchCurrentLink();
        
        if (!link || link.trim() === '') {
            hideLoader();
            showError();
            return;
        }
        
        const iframe = document.createElement('iframe');
        iframe.id = 'content-frame';
        iframe.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:1;display:none;';
        
        const maxWaitTime = setTimeout(() => {
            if (!hasLoaded && !hasError) {
                hasError = true;
                hideLoader();
                showError();
            }
        }, 20000);
        
        const errorCheckInterval = setInterval(() => {
            if (!hasLoaded && !hasError) {
                try {
                    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                    if (!iframeDoc) {
                        return;
                    }
                    
                    if (!iframeDoc.body) {
                        return;
                    }
                    
                    const bodyText = iframeDoc.body.innerText.toLowerCase();
                    const urlText = iframeDoc.location ? iframeDoc.location.href : '';
                    
                    const hasServerError = bodyText.includes('server') && bodyText.includes('ip address') && bodyText.includes('could not be found');
                    const hasDNSError = bodyText.includes('dns_probe_finished_nxdomain') || bodyText.includes('err_name_not_resolved');
                    const hasSiteError = bodyText.includes('this site can') && bodyText.includes('be reached');
                    const hasConnectionError = bodyText.includes('err_connection_refused') || bodyText.includes('err_connection_timed_out');
                    const isChromeError = urlText.includes('chrome-error://chromewebdata');
                    
                    if (hasServerError || hasDNSError || hasSiteError || hasConnectionError || isChromeError) {
                        hasError = true;
                        clearTimeout(maxWaitTime);
                        clearInterval(errorCheckInterval);
                        hideLoader();
                        showError();
                    }
                } catch (e) {
                }
            } else {
                clearInterval(errorCheckInterval);
            }
        }, 200);
        
        iframe.onload = () => {
            if (!hasError) {
                clearInterval(errorCheckInterval);
                
                try {
                    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                    if (!iframeDoc || !iframeDoc.body) {
                        hasError = true;
                        clearTimeout(maxWaitTime);
                        hideLoader();
                        showError();
                        return;
                    }
                    
                    const bodyText = iframeDoc.body.innerText.toLowerCase();
                    const urlText = iframeDoc.location ? iframeDoc.location.href : '';
                    
                    const hasServerError = bodyText.includes('server') && bodyText.includes('ip address') && bodyText.includes('could not be found');
                    const hasDNSError = bodyText.includes('dns_probe_finished_nxdomain') || bodyText.includes('err_name_not_resolved');
                    const hasSiteError = bodyText.includes('this site can') && bodyText.includes('be reached');
                    const hasConnectionError = bodyText.includes('err_connection_refused') || bodyText.includes('err_connection_timed_out');
                    const isChromeError = urlText.includes('chrome-error://chromewebdata');
                    const isEmptyPage = iframeDoc.body.innerHTML.trim().length < 20;
                    
                    if (hasServerError || hasDNSError || hasSiteError || hasConnectionError || isChromeError || isEmptyPage) {
                        hasError = true;
                        clearTimeout(maxWaitTime);
                        clearInterval(errorCheckInterval);
                        hideLoader();
                        showError();
                    } else {
                        hasLoaded = true;
                        clearTimeout(maxWaitTime);
                        clearInterval(errorCheckInterval);
                        iframe.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:1;display:block;visibility:visible;opacity:1;';
                        hideLoader();
                    }
                } catch (e) {
                    hasLoaded = true;
                    clearTimeout(maxWaitTime);
                    clearInterval(errorCheckInterval);
                    iframe.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:1;display:block;visibility:visible;opacity:1;';
                    hideLoader();
                }
            }
        };
        
        iframe.onerror = () => {
            if (!hasLoaded && !hasError) {
                hasError = true;
                clearTimeout(maxWaitTime);
                clearInterval(errorCheckInterval);
                hideLoader();
                showError();
            }
        };
        
        iframe.src = link;
        document.body.appendChild(iframe);
        
    } catch (error) {
        if (!hasError) {
            hasError = true;
            hideLoader();
            showError();
        }
    }
}

function hideLoader() {
    const loaderScreen = document.querySelector('.loader-screen');
    loaderScreen.classList.add('hide');
}

function showMaintenance(reason, note) {
    const iframe = document.getElementById('content-frame');
    const maintenanceContainer = document.querySelector('.maintenance-container');
    const reasonElement = document.getElementById('maintenance-reason');
    const noteElement = document.getElementById('maintenance-note');
    
    iframe.style.display = 'none';
    reasonElement.textContent = reason;
    noteElement.textContent = note;
    maintenanceContainer.classList.remove('hidden');
}

function showError() {
    const iframe = document.getElementById('content-frame');
    const errorContainer = document.querySelector('.error-container');
    
    if (iframe) {
        iframe.remove();
    }
    
    errorContainer.classList.remove('hidden');
}

window.retryPage = function() {
    const errorContainer = document.querySelector('.error-container');
    const maintenanceContainer = document.querySelector('.maintenance-container');
    const loaderScreen = document.querySelector('.loader-screen');
    
    if (errorContainer) errorContainer.classList.add('hidden');
    if (maintenanceContainer) maintenanceContainer.classList.add('hidden');
    if (loaderScreen) {
        loaderScreen.classList.remove('hide');
        loaderScreen.style.opacity = '1';
        loaderScreen.style.visibility = 'visible';
    }
    
    const iframe = document.getElementById('content-frame');
    if (iframe) {
        iframe.remove();
    }
    
    setTimeout(() => {
        window.location.reload(true);
    }, 200);
}

window.addEventListener('DOMContentLoaded', () => {
    loadContent();
});
