/* Conservative GPU-name matching. It removes vendor branding and punctuation,
   but never collapses different GPU model numbers or tiers. */
(function(root){
  function normalizeGpuName(value){
    return String(value??'')
      .toLowerCase()
      .replace(/\b(nvidia|geforce|amd|advanced micro devices|radeon|intel|graphics)\b/g,' ')
      .replace(/[^a-z0-9]+/g,' ')
      .trim()
      .replace(/\s+/g,' ');
  }
  function gpuNamesMatch(a,b){
    const left=normalizeGpuName(a),right=normalizeGpuName(b);
    return Boolean(left&&right&&left===right);
  }
  const api={normalizeGpuName,gpuNamesMatch};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.RigCheckGpuMatch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
