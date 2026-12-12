'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('PKMSVVLANDesktop',{
 nearby:()=>ipcRenderer.invoke('pkmsvv:lan-nearby'),
 connect:options=>ipcRenderer.invoke('pkmsvv:lan-connect',options)
});

contextBridge.exposeInMainWorld('PKMSVVUpdater',Object.fromEntries(['status','check','download','setAuto','install'].map(action=>[action,value=>ipcRenderer.invoke('pkmsvv:update:'+action,value)])));
