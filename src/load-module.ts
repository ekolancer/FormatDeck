export class ModuleLoadError extends Error{
  constructor(cause:unknown){
    super('Modul gagal dimuat. Input tetap tersedia.',{cause})
    this.name='ModuleLoadError'
  }
}

export async function loadModule<T>(load:()=>Promise<T>):Promise<T>{
  try{return await load()}catch(error){throw new ModuleLoadError(error)}
}
