/** Bedrock engine versions compare by major, minor and patch in that order. */
export function maxEngineVersion(versions: readonly number[][]): number[] {
  return versions.reduce<number[]>((highest, version) => {
    for (let i = 0; i < version.length; i++) {
      if (version[i] !== highest[i]) {
        return version[i] > (highest[i] ?? -1) ? version : highest;
      }
    }

    return highest;
  }, []);
}
