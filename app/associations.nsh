!define PAL_TYPE "BlackLabPALETTE.Image"
!define PAL_APPLI "Software\Classes\Applications\black-lab-palette.exe"
!define PAL_CLE "Software\Black-Lab\PALETTE"

!macro PAL_AJOUTER EXTENSION
  WriteRegStr SHCTX "Software\Classes\.${EXTENSION}\OpenWithProgids" "${PAL_TYPE}" ""
  WriteRegStr SHCTX "${PAL_CLE}\Capabilities\FileAssociations" ".${EXTENSION}" "${PAL_TYPE}"
  WriteRegStr SHCTX "${PAL_APPLI}\SupportedTypes" ".${EXTENSION}" ""
!macroend

!macro PAL_RETIRER EXTENSION
  DeleteRegValue SHCTX "Software\Classes\.${EXTENSION}\OpenWithProgids" "${PAL_TYPE}"
!macroend

!macro PAL_PREVENIR
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\Classes\${PAL_TYPE}" "" "Image"
  WriteRegStr SHCTX "Software\Classes\${PAL_TYPE}\DefaultIcon" "" "$INSTDIR\black-lab-palette.exe,0"
  WriteRegStr SHCTX "Software\Classes\${PAL_TYPE}\shell\open\command" "" '"$INSTDIR\black-lab-palette.exe" "%1"'
  WriteRegStr SHCTX "${PAL_APPLI}" "FriendlyAppName" "Black-Lab P.A.L.E.T.T.E."
  WriteRegStr SHCTX "${PAL_APPLI}\shell\open\command" "" '"$INSTDIR\black-lab-palette.exe" "%1"'
  WriteRegStr SHCTX "${PAL_CLE}\Capabilities" "ApplicationName" "Black-Lab P.A.L.E.T.T.E."
  WriteRegStr SHCTX "${PAL_CLE}\Capabilities" "ApplicationDescription" "Photo And Layer Editing Tool for Touch-up & Export"
  WriteRegStr SHCTX "${PAL_CLE}\Capabilities" "ApplicationIcon" "$INSTDIR\black-lab-palette.exe,0"
  WriteRegStr SHCTX "Software\RegisteredApplications" "Black-Lab PALETTE" "${PAL_CLE}\Capabilities"
  !insertmacro PAL_AJOUTER "png"
  !insertmacro PAL_AJOUTER "jpg"
  !insertmacro PAL_AJOUTER "jpeg"
  !insertmacro PAL_AJOUTER "webp"
  !insertmacro PAL_AJOUTER "ora"
  !insertmacro PAL_PREVENIR
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  !insertmacro PAL_RETIRER "png"
  !insertmacro PAL_RETIRER "jpg"
  !insertmacro PAL_RETIRER "jpeg"
  !insertmacro PAL_RETIRER "webp"
  !insertmacro PAL_RETIRER "ora"
  DeleteRegKey SHCTX "Software\Classes\${PAL_TYPE}"
  DeleteRegKey SHCTX "${PAL_APPLI}"
  DeleteRegValue SHCTX "Software\RegisteredApplications" "Black-Lab PALETTE"
  DeleteRegKey SHCTX "${PAL_CLE}"
  !insertmacro PAL_PREVENIR
!macroend
