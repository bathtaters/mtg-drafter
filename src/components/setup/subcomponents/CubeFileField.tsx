import type { ReactNode } from "react";
import type { CubeFile } from "types/setup";
import type { SetFile } from "../services/cubeFile.controller";
import FilePreview from "./FilePreview";
import FileInput from "components/base/common/FormElements/FileInput";
import Spinner from "components/base/common/Spinner";
import { FieldWrapper, HelpButton } from "../styles/FormStyles";
import { fileSettings } from "assets/constants";
import { uploadHelp } from "assets/strings";

/** Cube list upload: drop zone, then a preview of the loaded file
 *  (`children` show under the preview) */
export default function CubeFileField({
  file,
  fileLoading,
  setFile,
  children,
}: {
  file: CubeFile | null;
  fileLoading: boolean;
  setFile: SetFile;
  children?: ReactNode;
}) {
  return (
    <FieldWrapper label="Cube File">
      {!file && !fileLoading && <HelpButton tip={uploadHelp} />}
      {fileLoading ? (
        <Spinner />
      ) : file ? (
        <>
          <FilePreview file={file} clearFile={() => setFile(null)} />
          {children}
        </>
      ) : (
        <FileInput
          fileMimeType={fileSettings.type}
          helperText="DROP HERE"
          setFile={setFile}
        />
      )}
    </FieldWrapper>
  );
}
