/** Translate successful native chart tools into the approved view's chart protocol. */
export function createApprovedArtifactProjector({bindTable}){
  return async(event,context)=>{
    const message=event.data?.message;
    if(message?.isError)return[];
    const text=message?.content?.filter(block=>block.type==='text').map(block=>block.text).join('\n');
    let result;try{result=JSON.parse(text);}catch{return[];}
    const {artifact,preview}=result||{};
    if(!artifact||!preview||artifact.dataset?.workspaceId!==context.workspaceId)return[];
    if(artifact.origin?.sessionId!==context.sessionId)return[];
    const chartType=artifact.chartSpec?.chart_type||({bar:'Bar Chart',line:'Line Chart',scatter:'Scatter Plot'}[artifact.kind]);
    if(!chartType||!Array.isArray(preview.schema)||!Array.isArray(preview.rows))return[];
    const tableName=`native_${artifact.id}`;
    await bindTable(tableName,artifact.dataset.version,context);
    const rows=preview.rows.map(row=>Object.fromEntries(preview.schema.map((field,index)=>[field.name,row[index]])));
    return[
      {type:'action',action:'visualize',input_tables:[],display_instruction:artifact.title},
      {type:'result',status:'success',content:{question:artifact.title,result:{status:'ok',
        content:{rows,virtual:{table_name:tableName}},code:'',dialog:[],chart_id:artifact.id,
        refined_goal:{title:artifact.title,output_variable:'result_df',chart:{...(artifact.chartSpec||{encodings:{x:artifact.encoding?.x,y:artifact.encoding?.y},config:{}}),chart_type:chartType,
          title:artifact.title,subtitle:artifact.subtitle}}}}},
    ];
  };
}
