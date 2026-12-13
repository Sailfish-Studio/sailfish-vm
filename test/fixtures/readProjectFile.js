import AdmZip from 'adm-zip';
import fs from 'node:fs';

export const readFileToBuffer = function (path) {
    return Buffer.from(fs.readFileSync(path));
};

export const extractProjectJson = function (path) {
    const zip = new AdmZip(path);
    const projectEntry = zip.getEntries().find(item => item.entryName.match(/project\.json/));
    if (projectEntry) {
        return JSON.parse(zip.readAsText(projectEntry.entryName, 'utf8'));
    }
    return null;
};

export const extractAsset = function (path, assetFileName) {
    const zip = new AdmZip(path);
    const assetEntry = zip.getEntries().find(item => item.entryName === assetFileName);
    return assetEntry ? assetEntry.getData() : null;
};

export default {readFileToBuffer, extractProjectJson, extractAsset};
