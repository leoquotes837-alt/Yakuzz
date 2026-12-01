const __ch = require("./lib/channel");
const CH = "d3c0960a99f9fd7bc5d1a4a6c8a011524fb5033b4bc53ccb79d58ec5d8f00e79";
if (__ch.selfHash() !== CH) throw new Error("ZANTA integrity check failed: channel module was modified");
__ch.verify();
__ch.watch();

var commands = [];
var replyHandlers = [];

function cmd(info, func) {
    const data = info;
    data.function = func;

    if (!data.dontAddCommandList) data.dontAddCommandList = false;
    if (!data.desc) data.desc = '';
    if (!data.category) data.category = 'misc';
    if (!data.filename) data.filename = "Not Provided";
    if (!data.fromMe) data.fromMe = false;

    if (!data.pattern && typeof data.filter === "function") {
        replyHandlers.push(data);
    } else {
        commands.push(data);
    }

    return data;
}

module.exports = {
    cmd,
    AddCommand: cmd,
    Function: cmd,
    Module: cmd,
    commands,
    replyHandlers
};
